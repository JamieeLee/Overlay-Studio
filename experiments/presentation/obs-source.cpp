// SPDX-License-Identifier: MIT
// Experimental standalone libobs plugin. Never packaged with Studio.
#include "mirror-session.hpp"
#include <obs-module.h>
#include <algorithm>

OBS_DECLARE_MODULE()
MODULE_EXPORT const char *obs_module_description(void) { return "Loopback-only Overlay Studio native mirror experiment"; }

namespace {
struct Mirror {
  std::mutex mutex;
  uint32_t width=1920,height=1080;
  uint16_t port=0;
  std::unique_ptr<MirrorSession> session;
  gs_texture_t *texture=nullptr;
  std::shared_ptr<const Frame> uploaded;
};
const char *name(void *) { return "Overlay Studio Native Mirror (Experimental)"; }
void defaults(obs_data_t *settings) {
  obs_data_set_default_int(settings,"port",0);
  obs_data_set_default_int(settings,"width",1920);
  obs_data_set_default_int(settings,"height",1080);
}
obs_properties_t *properties(void *) {
  auto *p=obs_properties_create();
  obs_properties_add_int(p,"port","Loopback sender port (0 = off)",0,65535,1);
  obs_properties_add_int(p,"width","Canvas width",1,max_width,1);
  obs_properties_add_int(p,"height","Canvas height",1,max_height,1);
  return p;
}
void update(void *data,obs_data_t *settings) {
  auto& m=*static_cast<Mirror*>(data);
  const auto w=static_cast<uint32_t>(std::clamp(obs_data_get_int(settings,"width"),1LL,static_cast<long long>(max_width)));
  const auto h=static_cast<uint32_t>(std::clamp(obs_data_get_int(settings,"height"),1LL,static_cast<long long>(max_height)));
  const auto port=static_cast<uint16_t>(std::clamp(obs_data_get_int(settings,"port"),0LL,65535LL));
  std::unique_ptr<MirrorSession> previous;
  {
    std::lock_guard<std::mutex> lock(m.mutex);
    if(m.port==port&&m.width==w&&m.height==h&&(!port||m.session)) return;
    previous=std::move(m.session);
    m.port=port; m.width=w; m.height=h;
    // Create while holding state lock so renders cannot observe an old session.
    if(port) {
      try { m.session=std::make_unique<MirrorSession>(port,w,h); }
      catch(const std::exception&) { blog(LOG_WARNING,"[Overlay Studio mirror] unable to start receiver"); }
    }
  }
  // Cancel and join outside the render-facing state lock; no graphics calls here.
}
void *create(obs_data_t *settings,obs_source_t *) {
  try {
    auto m=std::make_unique<Mirror>();
    update(m.get(),settings);
    return m.release();
  } catch(const std::exception&) { return nullptr; }
}
void destroy(void *data) {
  auto m=std::unique_ptr<Mirror>(static_cast<Mirror*>(data));
  m->session.reset();
  if(m->texture) { obs_enter_graphics(); gs_texture_destroy(m->texture); obs_leave_graphics(); }
}
uint32_t width(void *data) {
  auto& m=*static_cast<Mirror*>(data); std::lock_guard<std::mutex> lock(m.mutex); return m.width;
}
uint32_t height(void *data) {
  auto& m=*static_cast<Mirror*>(data); std::lock_guard<std::mutex> lock(m.mutex); return m.height;
}
void render(void *data,gs_effect_t *) {
  auto& m=*static_cast<Mirror*>(data);
  std::shared_ptr<const Frame> frame;
  {
    std::lock_guard<std::mutex> lock(m.mutex);
    if(m.session) frame=m.session->snapshot();
  }
  if(!frame) { m.uploaded.reset(); return; }
  if(m.texture&&(gs_texture_get_width(m.texture)!=frame->width||gs_texture_get_height(m.texture)!=frame->height)) {
    gs_texture_destroy(m.texture); m.texture=nullptr; m.uploaded.reset();
  }
  if(!m.texture) m.texture=gs_texture_create(frame->width,frame->height,GS_RGBA,1,nullptr,GS_DYNAMIC);
  if(!m.texture) return;
  if(m.uploaded!=frame) {
    gs_texture_set_image(m.texture,frame->rgba.data(),frame->width*4,false);
    m.uploaded=std::move(frame);
  }
  // OSP1 is straight RGBA. Preserve caller's blend state and linear/sRGB mode.
  gs_blend_state_push();
  gs_enable_blending(true);
  gs_blend_function_separate(GS_BLEND_SRCALPHA,GS_BLEND_INVSRCALPHA,GS_BLEND_ONE,GS_BLEND_INVSRCALPHA);
  auto *effect=obs_get_base_effect(OBS_EFFECT_DEFAULT);
  while(gs_effect_loop(effect,"Draw")) obs_source_draw(m.texture,0,0,0,0,false);
  gs_blend_state_pop();
}
obs_source_info info{};
}
bool obs_module_load(void) {
  info.id="overlay_studio_native_mirror_experiment";
  info.type=OBS_SOURCE_TYPE_INPUT;
  info.output_flags=OBS_SOURCE_VIDEO|OBS_SOURCE_CUSTOM_DRAW;
  info.get_name=name;
  info.create=create;
  info.destroy=destroy;
  info.update=update;
  info.get_defaults=defaults;
  info.get_properties=properties;
  info.get_width=width;
  info.get_height=height;
  info.video_render=render;
  obs_register_source(&info);
  return true;
}
