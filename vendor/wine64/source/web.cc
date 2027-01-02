
// Runs the emulator in small steps, for a web page (or for taking the snapshot).
#include <time.h>
#include <sys/stat.h>
#include <deque>
#include <string>
#undef string
extern volatile int bx_web_yield, bx_web_halted; extern int bx_web_w, bx_web_h, bx_web_dirty; extern Bit8u *bx_web_fb;
static double web_now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
static double web_until = 0; static Bit64u web_vlimit = 0;
struct web_input { int kind, a, b, c; }; static std::deque<web_input> web_in; static Bit64u web_next = 0;
#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#define WEB extern "C" EMSCRIPTEN_KEEPALIVE
#else
#define WEB extern "C"
#endif
#define ZSTD_STATIC_LINKING_ONLY
#include "zstd_dec.h"
// The saved memory is kept packed as <name>.zst.
bool web_unpack(const char *name, Bit8u *to, size_t size) {
  char p[600]; snprintf(p, 600, "%s.zst", name); FILE *f = fopen(p, "rb"); if (!f) return 0;
  ZSTD_DStream *z = ZSTD_createDStream(); ZSTD_DCtx_setParameter(z, ZSTD_d_windowLogMax, 29); static char in[1 << 17]; ZSTD_outBuffer o = {to, size, 0}; size_t n;
  while ((n = fread(in, 1, sizeof in, f)) > 0) { ZSTD_inBuffer i = {in, n, 0}; while (i.pos < i.size && o.pos < o.size) { size_t r = ZSTD_decompressStream(z, &o, &i); if (ZSTD_isError(r)) { fprintf(stderr, "unpack: %s\n", ZSTD_getErrorName(r)); fclose(f); return 0; } } }
  ZSTD_freeDStream(z); fclose(f); remove(p); return o.pos == size;
}
// Every virtual millisecond or so. Input is fed one piece at a time, so the small buffers of a 1990s mouse and keyboard don't overflow.
void bx_web_events(void) {
  Bit64u v = bx_pc_system.time_usec();
  if (!web_in.empty() && v >= web_next) { web_input i = web_in.front(); web_in.pop_front(); web_next = v + 9000; if (i.kind == 0) DEV_kbd_gen_scancode(i.a); else if (i.kind == 2) DEV_mouse_motion(0, 0, i.a, i.c, false); else DEV_mouse_motion(i.a, i.b, 0, i.c, false); }
  if (v >= web_vlimit || web_now() >= web_until) { bx_web_yield = 1; BX_CPU(0)->async_event = 1; }
}
WEB int web_run(int ms, int vms) { // gives back how many virtual milliseconds went by
  Bit64u v0 = bx_pc_system.time_usec(); bx_web_yield = 0; bx_web_halted = 0; web_until = web_now() + ms; web_vlimit = v0 + (Bit64u)vms * 1000; do BX_CPU(0)->cpu_loop(); while (!bx_web_yield && !bx_pc_system.kill_bochs_request); return (int)((bx_pc_system.time_usec() - v0) / 1000);
}
WEB double web_ticks(void) { return (double)bx_pc_system.time_ticks(); }
WEB double web_icount(void) { return (double)BX_CPU(0)->get_icount(); }
WEB void web_key(int k, int up) { web_in.push_back({0, (int)(k | (up ? BX_KEY_RELEASED : 0)), 0, 0}); }
WEB void web_mouse(int dx, int dy, int buttons) { if (!web_in.empty() && web_in.back().kind == 1 && web_in.back().c == buttons && web_in.back().a * dx >= 0 && web_in.back().b * dy >= 0 && abs(web_in.back().a + dx) < 100 && abs(web_in.back().b + dy) < 100) { web_in.back().a += dx; web_in.back().b += dy; } else web_in.push_back({1, dx, dy, buttons}); }
WEB void web_wheel(int dz, int buttons) { web_in.push_back({2, dz, 0, buttons}); }
WEB int web_unzip(const char *from, const char *to) { // the disk travels packed
  FILE *f = fopen(from, "rb"), *t = fopen(to, "wb"); if (!f || !t) return 0; ZSTD_DStream *z = ZSTD_createDStream(); ZSTD_DCtx_setParameter(z, ZSTD_d_windowLogMax, 29); static char in[1 << 17], out[1 << 20]; size_t n; int ok = 1;
  while (ok && (n = fread(in, 1, sizeof in, f)) > 0) { ZSTD_inBuffer i = {in, n, 0}; while (i.pos < i.size) { ZSTD_outBuffer o = {out, sizeof out, 0}; if (ZSTD_isError(ZSTD_decompressStream(z, &o, &i))) { ok = 0; break; } fwrite(out, 1, o.pos, t); } }
  ZSTD_freeDStream(z); fclose(f); fclose(t); remove(from); return ok;
}
WEB int web_pending(void) { return (int)web_in.size(); }
WEB int web_width(void) { return bx_web_w; } WEB int web_height(void) { return bx_web_h; } WEB Bit8u *web_fb(void) { return bx_web_fb; }
WEB int web_dirty(void) { int d = bx_web_dirty; bx_web_dirty = 0; return d; }
#ifndef __EMSCRIPTEN__
#include <unistd.h>
static std::string web_file(const char *p) { std::string s; FILE *f = fopen(p, "r"); if (!f) return s; char b[4096]; size_t n; while ((n = fread(b, 1, 4096, f))) s.append(b, n); fclose(f); return s; }
static void web_ppm(const char *p) { if (!bx_web_fb || !bx_web_w) return; FILE *f = fopen(p, "wb"); fprintf(f, "P6 %d %d 255\n", bx_web_w, bx_web_h); for (int i = 0; i < bx_web_w * bx_web_h; i++) { Bit8u *c = bx_web_fb + i * 4, o[3] = {c[2], c[1], c[0]}; fwrite(o, 1, 3, f); } fclose(f); }
// Native: runs until the guest writes WEBREADY on the serial port, then saves a snapshot.
static void web_native(void) {
  const char *to = getenv("WEB_SAVE"); double t0 = web_now(), lim = getenv("WEB_SECS") ? atof(getenv("WEB_SECS")) * 1e3 : 1e9; int n = 0;
  while (web_now() - t0 < lim && !bx_pc_system.kill_bochs_request) { web_run(1000, 100000); if (++n % 5 == 0) { web_ppm("screen.ppm"); fprintf(stderr, "%.0fs %.0fM instr\n", (web_now() - t0) / 1e3, web_icount() / 1e6); }
    if (to && web_file("serial.txt").find("WEBREADY") != std::string::npos) { web_ppm("screen.ppm"); mkdir(to, 0755); SIM->save_state(to); fprintf(stderr, "saved after %.0fs, %.0fM instr\n", (web_now() - t0) / 1e3, web_icount() / 1e6); return; } }
  web_ppm("screen.ppm");
}
#endif
