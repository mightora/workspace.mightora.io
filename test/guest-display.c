/* This probe is compiled only on CI and never distributed in the app. */
#include <errno.h>
#include <fcntl.h>
#include <linux/fb.h>
#include <linux/input.h>
#include <poll.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <unistd.h>
#include <time.h>

static void fill(unsigned char *mem, struct fb_fix_screeninfo *f,
                 struct fb_var_screeninfo *v, uint32_t r, uint32_t g, uint32_t b) {
  uint32_t p=(r<<v->red.offset)|(g<<v->green.offset)|(b<<v->blue.offset);
  for(unsigned y=0;y<v->yres;y++){
    uint32_t *line=(uint32_t *)(mem+(y+v->yoffset)*f->line_length);
    for(unsigned x=0;x<v->xres;x++)line[x+v->xoffset]=p;
  }
}
int main(void){
  int fd=open("/dev/fb0",O_RDWR);
  if(fd<0){perror("fb open");return 1;}
  struct fb_fix_screeninfo f;struct fb_var_screeninfo v;
  if(ioctl(fd,FBIOGET_FSCREENINFO,&f)||ioctl(fd,FBIOGET_VSCREENINFO,&v)||v.bits_per_pixel!=32){perror("fb info");return 2;}
  unsigned char *mem=mmap(0,f.smem_len,PROT_READ|PROT_WRITE,MAP_SHARED,fd,0);
  if(mem==MAP_FAILED){perror("fb mmap");return 3;}
  fill(mem,&f,&v,210,25,35);
  struct pollfd inputs[16];int n=0;
  for(int i=0;i<16;i++){
    char path[64];snprintf(path,sizeof(path),"/dev/input/event%d",i);
    int in=open(path,O_RDONLY|O_NONBLOCK);if(in>=0)inputs[n++]=(struct pollfd){in,POLLIN,0};
  }
  if(!n){fprintf(stderr,"No input devices\n");return 4;}
  int key=0,mouse=0;
  time_t end=time(NULL)+45;
  while(time(NULL)<end){
    if(poll(inputs,n,100)<0&&errno!=EINTR)return 5;
    for(int i=0;i<n;i++){
      if(!(inputs[i].revents&POLLIN))continue;
      struct input_event e;
      while(read(inputs[i].fd,&e,sizeof(e))==sizeof(e)){
        if(e.type==EV_KEY&&e.value==1){
          if(e.code==KEY_A){key=1;fill(mem,&f,&v,20,200,40);}
          if(e.code==BTN_LEFT){mouse=1;fill(mem,&f,&v,20,40,220);}
        }
      }
    }
    if(key&&mouse){puts("Guest received keyboard and pointer");fflush(stdout);sleep(3);return 0;}
  }
  fprintf(stderr,"Input timed out: keyboard=%d pointer=%d\n",key,mouse);
  return 6;
}
