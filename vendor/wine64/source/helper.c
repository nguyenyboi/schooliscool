// Stays open inside the little PC (the 32-bit one and the 64-bit one), starts the program, and tells the page which windows there are so Test OS can show each as its own window.
// Everything goes through small files in C:\sic: go (what to run), cmd (what the page wants), wins (the windows, top one first), ended.
#include <windows.h>
#include <tlhelp32.h>
#define D "C:\\sic\\"
static char out[32768], was[32768]; static int n; static HWND old[64]; static int olds; static DWORD me; static int SW, SH, last = -1;
static void mark(const char *p, const char *t, int k) { HANDLE f = CreateFileA(p, GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, 0, CREATE_ALWAYS, 0, 0); DWORD g; if (f == INVALID_HANDLE_VALUE) return; WriteFile(f, t, k < 0 ? lstrlenA(t) : k, &g, 0); CloseHandle(f); }
static int load(const char *p, char *t, int max) { HANDLE f = CreateFileA(p, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, 0, OPEN_EXISTING, 0, 0); DWORD g = 0; if (f == INVALID_HANDLE_VALUE) return 0; ReadFile(f, t, max - 1, &g, 0); CloseHandle(f); t[g] = 0; return g; }
static int shown(HWND w) { RECT r; char c[40] = ""; if (!IsWindowVisible(w)) return 0; GetWindowRect(w, &r); if (r.right <= r.left || r.bottom <= r.top) return 0; for (int i = 0; i < olds; i++) if (old[i] == w) return 0; GetClassNameA(w, c, 40); return lstrcmpiA(c, "Shell_TrayWnd") && lstrcmpiA(c, "Progman") && lstrcmpA(c, "#32769"); }
static void edges(HWND w, RECT *e) { LONG s = GetWindowLongA(w, GWL_STYLE); SetRectEmpty(e); if ((s & WS_CAPTION) == WS_CAPTION) AdjustWindowRectEx(e, s & ~(WS_VSCROLL | WS_HSCROLL), FALSE, GetWindowLongA(w, GWL_EXSTYLE)); }
static BOOL CALLBACK first(HWND w, LPARAM l) { if (olds < 64 && IsWindowVisible(w)) old[olds++] = w; return TRUE; }
static BOOL CALLBACK one(HWND w, LPARAM l) {
  if (!shown(w) || n > 30000) return TRUE; RECT r, e; WCHAR t[160] = L""; char u[500], c[40] = ""; DWORD pid; GetWindowRect(w, &r); edges(w, &e); LONG s = GetWindowLongA(w, GWL_STYLE); InternalGetWindowText(w, t, 160); GetWindowThreadProcessId(w, &pid); GetClassNameA(w, c, 40);
  WideCharToMultiByte(CP_UTF8, 0, t, -1, u, 500, 0, 0); for (char *p = u; *p; p++) if ((unsigned char)*p < 32) *p = ' ';
  int f = ((s & WS_CAPTION) == WS_CAPTION) | !!(s & WS_THICKFRAME) << 1 | !!IsIconic(w) << 2 | !!IsZoomed(w) << 3 | !IsWindowEnabled(w) << 4 | (!lstrcmpA(c, "#32768") || !lstrcmpiA(c, "ComboLBox") || !lstrcmpiA(c, "tooltips_class32") || (s & WS_CAPTION) != WS_CAPTION && GetWindowLongA(w, GWL_EXSTYLE) & (WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE)) << 5 | (w == GetForegroundWindow()) << 6;
  n += wsprintfA(out + n, "%u %d %d %d %d %u %u %d ", (unsigned)(ULONG_PTR)w, r.left - e.left, r.top - e.top, r.right - r.left - (e.right - e.left), r.bottom - r.top - (e.bottom - e.top), f, (unsigned)(ULONG_PTR)GetWindow(w, GW_OWNER), pid); lstrcpyA(out + n, u); n += lstrlenA(u); out[n++] = '\n'; return TRUE;
}
static int num(char **p) { while (**p == ' ') ++*p; int m = **p == '-', v = 0; *p += m; while (**p >= '0' && **p <= '9') v = v * 10 + *(*p)++ - '0'; return m ? -v : v; }
static HANDLE run;
// What the page asks for, one per line: number, letter, window, two numbers.
static void todo(void) {
  static char t[8192]; if (!load(D "cmd", t, sizeof t)) return; char *p = t;
  while (*p) {
    int k = num(&p); if (*p != ' ') { while (*p && *p != '\n') p++; if (*p) p++; continue; } p++; char c = *p; if (c) p++; HWND w = (HWND)(ULONG_PTR)(unsigned)num(&p); int a = num(&p), b = num(&p); while (*p && *p != '\n') p++; if (*p) p++; if (k <= last) continue; last = k;
    if (c == 'k' && run) TerminateProcess(run, 1); if (!IsWindow(w)) continue;
    if (c == 'f') { if (IsIconic(w)) ShowWindowAsync(w, SW_RESTORE); SetForegroundWindow(w); SetWindowPos(w, HWND_TOP, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_ASYNCWINDOWPOS); }
    if (c == 'c') PostMessageA(w, WM_SYSCOMMAND, SC_CLOSE, 0);
    if (c == 's') { RECT r, e; if (IsZoomed(w)) ShowWindow(w, SW_RESTORE); edges(w, &e); GetWindowRect(w, &r); int x = r.left - e.left, y = r.top - e.top; if (x + a > SW) x = SW - a; if (y + b > SH) y = SH - b; if (x < 0) x = 0; if (y < 0) y = 0; SetWindowPos(w, 0, x + e.left, y + e.top, a + e.right - e.left, b + e.bottom - e.top, SWP_NOZORDER | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS); }
  }
}
static void set(HKEY k, const char *name, const WCHAR *home, const WCHAR *more) { WCHAR v[400]; lstrcpyW(v, home); lstrcatW(v, more); WCHAR wn[80]; MultiByteToWideChar(CP_UTF8, 0, name, -1, wn, 80); RegSetValueExW(k, wn, 0, REG_SZ, (BYTE *)v, lstrlenW(v) * 2 + 2); }
// The person's folders are the ones Test OS has.
static void folders(const WCHAR *home) {
  for (int i = 0; i < 2; i++) { HKEY k; if (RegCreateKeyExA(HKEY_CURRENT_USER, i ? "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders" : "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders", 0, 0, 0, KEY_ALL_ACCESS, 0, &k, 0)) continue;
    set(k, "Desktop", home, L"\\Desktop"); set(k, "Personal", home, L"\\Documents"); set(k, "My Pictures", home, L"\\Pictures"); set(k, "{374DE290-123F-4565-9164-39C4925E467B}", home, L"\\Downloads"); set(k, "AppData", home, L"\\AppData\\Roaming"); set(k, "Local AppData", home, L"\\AppData\\Local"); RegCloseKey(k); }
  HKEY o; if (!RegCreateKeyExA(HKEY_CURRENT_USER, "Software\\Wine\\DllOverrides", 0, 0, 0, KEY_ALL_ACCESS, 0, &o, 0)) { RegSetValueExA(o, "wineboot.exe", 0, REG_SZ, (BYTE *)"native", 7); RegCloseKey(o); } // so that restarting Windows restarts Test OS
  WCHAR v[400]; SetEnvironmentVariableW(L"USERPROFILE", home); lstrcpyW(v, home); lstrcatW(v, L"\\AppData\\Roaming"); SetEnvironmentVariableW(L"APPDATA", v); lstrcpyW(v, home); lstrcatW(v, L"\\AppData\\Local"); SetEnvironmentVariableW(L"LOCALAPPDATA", v); SetEnvironmentVariableA("HOMEDRIVE", "C:"); SetEnvironmentVariableW(L"HOMEPATH", home + 2); for (const WCHAR *p = home; *p; p++) if (*p == '\\') lstrcpyW(v, p + 1); SetEnvironmentVariableW(L"USERNAME", v);
  for (int i = 0; i < 4; i++) { const char *t[] = {"http\\shell\\open\\command", "https\\shell\\open\\command", "htmlfile\\shell\\open\\command", "http\\shell\\open\\ddeexec"}; HKEY k; if (i == 3) { RegDeleteKeyA(HKEY_CLASSES_ROOT, t[i]); continue; } if (!RegCreateKeyExA(HKEY_CLASSES_ROOT, t[i], 0, 0, 0, KEY_ALL_ACCESS, 0, &k, 0)) { const char *c = "\"C:\\sic\\open.exe\" \"%1\""; RegSetValueExA(k, 0, 0, REG_SZ, (BYTE *)c, lstrlenA(c) + 1); RegCloseKey(k); } }
}
static BOOL CALLBACK shut(HWND w, LPARAM l) { if (shown(w)) PostMessageA(w, WM_CLOSE, 0, 0); return TRUE; }
static void start(void) {
  char t[2400]; WCHAR w[2400], cmd[1200]; if (!load(D "go", t, sizeof t)) return; DeleteFileA(D "go"); MultiByteToWideChar(CP_UTF8, 0, t, -1, w, 2400); WCHAR *l[4] = {w, L"", L"", L""}; for (int i = 1, j = 0; w[j]; j++) if (w[j] == '\n') { w[j] = 0; if (i < 4) l[i++] = w + j + 1; }
  // how, its folder, its path, the person's folder ("bye" closes everything: used before the snapshot)
  if (w[0] == 'b') { EnumWindows(shut, 0); return; }
  int con = l[0][0] == 'c'; if (*l[3]) folders(l[3]); SetCurrentDirectoryW(l[1]); wsprintfW(cmd, con ? L"cmd /k \"\"%s\"\"" : L"\"%s\"", l[2]); STARTUPINFOW s = {sizeof s}; PROCESS_INFORMATION p; if (con) s.lpTitle = l[2];
  if (CreateProcessW(0, cmd, 0, 0, FALSE, CREATE_NEW_CONSOLE, 0, l[1], &s, &p)) { CloseHandle(p.hThread); run = p.hProcess; } else { char e[40]; wsprintfA(e, "fail %d\n", GetLastError()); mark(D "ended", e, -1); }
}
// The picture on the desktop. Other programs' changes only show up in the registry.
static void picture(char *p) { HKEY k; DWORD n = MAX_PATH; *p = 0; if (RegOpenKeyExA(HKEY_CURRENT_USER, "Control Panel\\Desktop", 0, KEY_READ, &k)) return; if (RegQueryValueExA(k, "Wallpaper", 0, 0, (BYTE *)p, &n)) *p = 0; RegCloseKey(k); }
int WINAPI WinMain(HINSTANCE a, HINSTANCE b, LPSTR c, int d) {
  MSG m; PeekMessageA(&m, 0, 0, 0, 0); SW = GetSystemMetrics(SM_CXSCREEN); SH = GetSystemMetrics(SM_CYSCREEN); EnumWindows(first, 0); mark(D "ready", "1", 1); char paper[MAX_PATH] = ""; picture(paper);
  for (int i = 0;; i++) {
    start(); todo();
    if (run && WaitForSingleObject(run, 0) == WAIT_OBJECT_0) { DWORD x = 0; char e[40]; GetExitCodeProcess(run, &x); CloseHandle(run); run = 0; wsprintfA(e, "exit %u\n", x); mark(D "ended", e, -1); }
    n = 0; EnumWindows(one, 0); lstrcpyA(out + n, ".\n"); n += 2; if (lstrcmpA(out, was)) { lstrcpyA(was, out); mark(D "wins", out, n); }
    if (i % 8 == 0) { char p[MAX_PATH + 2] = ""; picture(p); if (*p && lstrcmpA(p, paper)) { lstrcpyA(paper, p); lstrcatA(p, "\n"); mark(D "paper", p, -1); } }
    Sleep(120);
  }
}
