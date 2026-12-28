// SPDX-License-Identifier: MIT
// Real libobs module loading and rendered pixel acceptance (Linux SDK gate).
#include "fixture-server.hpp"
#include <algorithm>
#include <obs.h>
#include <graphics/vec4.h>
#include <array>
#include <cmath>
#include <functional>

namespace {
struct Source {
  obs_source_t *source=nullptr;
  Source(const char *name,uint16_t port) {
    auto *settings=obs_data_create();
    obs_data_set_int(settings,"port",port); obs_data_set_int(settings,"width",W); obs_data_set_int(settings,"height",H);
    source=obs_source_create("overlay_studio_native_mirror_experiment",name,settings,nullptr);
    obs_data_release(settings);
    require(source!=nullptr,"create native OBS source");
    obs_source_inc_active(source);
    require(obs_source_get_width(source)==W&&obs_source_get_height(source)==H,"source dimensions");
  }
  ~Source() { if(source){obs_source_dec_active(source);obs_source_release(source);} }
  void port(uint16_t p) {
    auto *settings=obs_data_create(); obs_data_set_int(settings,"port",p);
    obs_source_update(source,settings); obs_data_release(settings);
  }
};
using Pixel=std::array<uint8_t,4>;
using Samples=std::array<Pixel,3>;
struct Graphics {
  gs_texrender_t *target=nullptr;
  gs_stagesurf_t *stage=nullptr;
  Graphics() {
    obs_enter_graphics();
    target=gs_texrender_create(GS_RGBA,GS_ZS_NONE);
    stage=gs_stagesurface_create(W,H,GS_RGBA);
    obs_leave_graphics();
    require(target&&stage,"allocate real OBS GPU render and staging surfaces");
  }
  ~Graphics() {
    obs_enter_graphics(); gs_texrender_destroy(target); gs_stagesurface_destroy(stage); obs_leave_graphics();
  }
  Samples sample(obs_source_t *source,bool blue) {
    obs_enter_graphics();
    gs_texrender_reset(target);
    const bool previous=gs_set_linear_srgb(false);
    bool ok=gs_texrender_begin(target,W,H);
    Samples result{};
    if(ok) {
      vec4 background; vec4_set(&background,0,0,blue?1.f:0.f,blue?1.f:0.f);
      gs_clear(GS_CLEAR_COLOR,&background,0,0);
      gs_ortho(0,W,0,H,-100,100);
      obs_source_video_render(source);
      gs_texrender_end(target);
      gs_stage_texture(stage,gs_texrender_get_texture(target));
      uint8_t *data=nullptr; uint32_t stride=0;
      ok=gs_stagesurface_map(stage,&data,&stride);
      if(ok) {
        for(size_t i=0;i<3;i++) {
          const auto offset=(H/2)*stride+(W*(2*i+1)/6)*4;
          std::copy_n(data+offset,4,result[i].begin());
        }
        gs_stagesurface_unmap(stage);
      }
    }
    gs_set_linear_srgb(previous); obs_leave_graphics();
    require(ok,"GPU render/readback failed");
    return result;
  }
  void expect(Source& source,const Samples& expected,const char *label,bool blue=false) {
    auto deadline=std::chrono::steady_clock::now()+std::chrono::seconds(5);
    Samples got{};
    do {
      got=sample(source.source,blue);
      bool matches=true;
      for(size_t p=0;p<3;p++) for(size_t c=0;c<4;c++)
        if(std::abs(int(got[p][c])-int(expected[p][c]))>2)matches=false;
      if(matches) { std::cout<<"OBS pixels PASS: "<<label<<std::endl; return; }
      std::this_thread::sleep_for(std::chrono::milliseconds(25));
    } while(std::chrono::steady_clock::now()<deadline);
    for(const auto& p:got) std::cerr<<int(p[0])<<","<<int(p[1])<<","<<int(p[2])<<","<<int(p[3])<<" ";
    std::cerr<<std::endl;
    throw std::runtime_error(label);
  }
};
Samples visible(uint8_t red) { return {{{red,0,0,255},{128,0,0,128},{0,0,0,0}}}; }
Samples empty{};
void test() {
  Server a,b,c;
  Source one("native-one",a.port),two("native-two",b.port);
  Graphics graphics;
  a.accept_peer(); b.accept_peer();
  graphics.expect(one,empty,"transparent until complete frame");
  a.send_frame(1,200); b.send_frame(1,80);
  graphics.expect(one,visible(200),"straight alpha on transparent");
  graphics.expect(two,visible(80),"independent second source");
  graphics.expect(one,{{{200,0,0,255},{128,0,127,255},{0,0,255,255}}},"straight alpha over opaque blue",true);
  a.send_frame(2,30); a.send_frame(3,55); a.send_frame(4,100);
  graphics.expect(one,visible(100),"newest complete sequence");
  a.send_frame(5,255,true);
  graphics.expect(one,empty,"corrupt frame clears previous texture");
  a.accept_peer(); a.send_frame(1,240);
  graphics.expect(one,visible(240),"fresh reconnect resets sequence");
  a.send_frame(2,100,false,W/2,H);
  graphics.expect(one,empty,"wrong canvas rejected");
  a.accept_peer(); a.send_frame(1,210);
  graphics.expect(one,visible(210),"reconnect after wrong canvas");
  a.close_peer(); graphics.expect(one,empty,"disconnect clears");
  a.accept_peer(); a.send_frame(1,190);
  graphics.expect(one,visible(190),"reconnect after EOF");
  graphics.expect(one,empty,"idle expiry clears");
  a.accept_peer(); a.send_frame(1,170);
  graphics.expect(one,visible(170),"resume after idle expiry");
  one.port(0);
  graphics.expect(one,empty,"active source port off clears");
  one.port(c.port);
  c.accept_peer(); c.send_frame(1,120);
  graphics.expect(one,visible(120),"different port on same source identity");
  const auto start=std::chrono::steady_clock::now();
  obs_source_dec_active(one.source); obs_source_release(one.source); one.source=nullptr; obs_wait_for_destroy_queue();
  require(std::chrono::steady_clock::now()-start<std::chrono::seconds(2),"bounded source release");
}
}
int main(int argc,char **argv) {
  bool started=false;
  try {
    require(argc==3,"usage: obs-smoke MODULE GRAPHICS_MODULE");
    require(obs_startup("en-US",nullptr,nullptr),"actual libobs startup"); started=true;
    if(std::string(argv[2])=="--headless") {
      // Load the exact installed runtime and create real source/socket instances
      // without initializing a graphics device on the hosted Windows runner.
      require(obs_get_version()==LIBOBS_API_VER,"runtime/header API version mismatch");
      obs_module_t *module=nullptr;
      require(obs_open_module(&module,argv[1],".")==MODULE_SUCCESS,"load actual module");
      require(obs_init_module(module),"register actual native input");
      {
        Server a,b;
        Source one("native-one",a.port),two("native-two",b.port);
        a.accept_peer(); b.accept_peer();
        a.send_frame(1,200); b.send_frame(1,80);
        require(std::string(obs_source_get_id(one.source))=="overlay_studio_native_mirror_experiment","source registration identity");
      }
      obs_wait_for_destroy_queue();
      obs_shutdown(); started=false;
      std::cout<<"PASS: actual OBS "<<LIBOBS_API_MAJOR_VER<<"."<<LIBOBS_API_MINOR_VER<<"."<<LIBOBS_API_PATCH_VER<<" runtime loaded and native source sessions destroyed (headless)"<<std::endl;
      return 0;
    }
    obs_video_info video{};
    video.graphics_module=argv[2]; video.fps_num=30; video.fps_den=1;
    video.base_width=video.output_width=W; video.base_height=video.output_height=H;
    video.output_format=VIDEO_FORMAT_RGBA; video.colorspace=VIDEO_CS_709;
    video.range=VIDEO_RANGE_FULL; video.scale_type=OBS_SCALE_DISABLE;
    require(obs_reset_video(&video)==OBS_VIDEO_SUCCESS,"actual OBS graphics startup");
    obs_module_t *module=nullptr;
    require(obs_open_module(&module,argv[1],".")==MODULE_SUCCESS,"load actual module");
    require(obs_init_module(module),"register actual native input");
    test();
    obs_shutdown();
    std::cout<<"PASS: actual libobs native source render/lifecycle"<<std::endl;
    return 0;
  } catch(const std::exception& e) {
    std::cerr<<"OBS SDK proof failed: "<<e.what()<<std::endl;
    if(started)obs_shutdown();
    return 1;
  }
}
