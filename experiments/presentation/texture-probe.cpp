// SPDX-License-Identifier: MIT
// Windows-only experiment: duplicate an Electron-owned NT texture handle
// while the producer retains its paint object. No OBS or production code.
// Static readback is a capability probe, NOT a synchronization protocol.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <d3d11_1.h>
#include <dxgi1_2.h>
#include <wrl/client.h>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <array>
#include <cmath>
using Microsoft::WRL::ComPtr;
struct Handle {
  HANDLE value=nullptr;
  ~Handle(){if(value)CloseHandle(value);}
};
int main(int argc,char** argv) {
  if(argc!=3) {std::cerr<<"usage: texture-probe PARENT_PID NT_HANDLE\n";return 1;}
  char *end=nullptr;
  const auto pid=std::strtoul(argv[1],&end,10);
  if(!pid||*end)return 1;
  const auto numeric=std::strtoull(argv[2],&end,10);
  if(!numeric||*end||numeric>UINTPTR_MAX)return 1;
  Handle parent{OpenProcess(PROCESS_DUP_HANDLE,FALSE,static_cast<DWORD>(pid))},shared;
  if(!parent.value||!DuplicateHandle(parent.value,reinterpret_cast<HANDLE>(static_cast<uintptr_t>(numeric)),
       GetCurrentProcess(),&shared.value,0,FALSE,DUPLICATE_SAME_ACCESS)){
    std::cout<<"UNAVAILABLE: NT handle duplication failed ("<<GetLastError()<<")\n";return 2;
  }
  ComPtr<IDXGIFactory1> factory;
  if(FAILED(CreateDXGIFactory1(IID_PPV_ARGS(&factory)))){std::cout<<"UNAVAILABLE: DXGI factory\n";return 2;}
  for(UINT index=0;;index++){
    ComPtr<IDXGIAdapter1> adapter;
    if(factory->EnumAdapters1(index,&adapter)!=S_OK)break;
    ComPtr<ID3D11Device> device;ComPtr<ID3D11DeviceContext> context;
    if(FAILED(D3D11CreateDevice(adapter.Get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,D3D11_CREATE_DEVICE_BGRA_SUPPORT,
        nullptr,0,D3D11_SDK_VERSION,&device,nullptr,&context)))continue;
    ComPtr<ID3D11Device1> device1;
    if(FAILED(device.As(&device1)))continue;
    ComPtr<ID3D11Texture2D> texture;
    if(FAILED(device1->OpenSharedResource1(shared.value,IID_PPV_ARGS(&texture))))continue;
    D3D11_TEXTURE2D_DESC desc{};texture->GetDesc(&desc);
    std::cout<<"Opened Electron NT texture on adapter "<<index<<", "<<desc.Width<<"x"<<desc.Height
             <<", DXGI format "<<desc.Format<<", misc flags "<<desc.MiscFlags<<"\n";
    const bool bgra=desc.Format==DXGI_FORMAT_B8G8R8A8_UNORM||desc.Format==DXGI_FORMAT_B8G8R8A8_UNORM_SRGB||desc.Format==DXGI_FORMAT_B8G8R8A8_TYPELESS;
    const bool rgba=desc.Format==DXGI_FORMAT_R8G8B8A8_UNORM||desc.Format==DXGI_FORMAT_R8G8B8A8_UNORM_SRGB||desc.Format==DXGI_FORMAT_R8G8B8A8_TYPELESS;
    if((!rgba&&!bgra)||desc.Width!=320||desc.Height!=180||desc.SampleDesc.Count!=1||
       desc.ArraySize!=1||desc.MipLevels!=1){
      std::cout<<"UNAVAILABLE: unexpected texture layout\n";return 2;
    }
    // Electron ARGB has no keyed mutex. This one-shot static diagnostic is not
    // safe evidence of continuous-frame lifetime/fence synchronization.
    if(desc.MiscFlags&D3D11_RESOURCE_MISC_SHARED_KEYEDMUTEX){
      std::cout<<"UNAVAILABLE: unexpected keyed-mutex producer; no guessed key\n";return 2;
    }
    desc.Usage=D3D11_USAGE_STAGING;desc.BindFlags=0;desc.CPUAccessFlags=D3D11_CPU_ACCESS_READ;desc.MiscFlags=0;
    ComPtr<ID3D11Texture2D> stage;
    if(FAILED(device->CreateTexture2D(&desc,nullptr,&stage))){std::cout<<"UNAVAILABLE: staging texture\n";return 2;}
    context->CopyResource(stage.Get(),texture.Get());
    D3D11_MAPPED_SUBRESOURCE map{};
    if(FAILED(context->Map(stage.Get(),0,D3D11_MAP_READ,0,&map))){std::cout<<"UNAVAILABLE: staging readback\n";return 2;}
    const std::array<std::array<int,4>,3> expected{{{255,0,0,255},{0,0,255,255},{0,0,0,0}}};
    const std::array<unsigned,3> xs{{40,140,280}};
    bool correct=true;
    for(size_t p=0;p<xs.size();p++){
      const auto* bytes=static_cast<const uint8_t*>(map.pData)+40*map.RowPitch+xs[p]*4;
      const std::array<int,4> pixel{{bytes[bgra?2:0],bytes[1],bytes[bgra?0:2],bytes[3]}};
      std::cout<<"sample "<<p<<": "<<pixel[0]<<","<<pixel[1]<<","<<pixel[2]<<","<<pixel[3]<<"\n";
      for(size_t c=0;c<4;c++)if(std::abs(pixel[c]-expected[p][c])>3)correct=false;
    }
    context->Unmap(stage.Get(),0);
    if(!correct){std::cout<<"UNAVAILABLE: opened texture but static pixels not verified\n";return 2;}
    std::cout<<"PASS: duplicated Electron NT texture, D3D11 static RGB/alpha readback\n";return 0;
  }
  std::cout<<"UNAVAILABLE: no enumerated D3D11 adapter imported the NT texture\n";return 2;
}
