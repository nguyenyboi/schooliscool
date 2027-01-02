// Stays open on the little PC's desktop and starts programs. /tmp/go holds "win name" or "con name".
#include <windows.h>
#include <stdio.h>
static void mark(const char *p, const char *t) { HANDLE f = CreateFileA(p, GENERIC_WRITE, 0, 0, CREATE_ALWAYS, 0, 0); DWORD n; WriteFile(f, t, lstrlenA(t), &n, 0); CloseHandle(f); }
static BOOL CALLBACK shut(HWND w, LPARAM l) { if (IsWindowVisible(w) && (GetWindowLongA(w, GWL_STYLE) & WS_CAPTION) == WS_CAPTION) PostMessageA(w, WM_CLOSE, 0, 0); return TRUE; }
static int n_; static BOOL CALLBACK count(HWND w, LPARAM l) { if (IsWindowVisible(w)) n_++; return TRUE; }
int WINAPI WinMain(HINSTANCE a, HINSTANCE b, LPSTR c, int d) {
  SetCurrentDirectoryA("C:\\app"); MSG m; PeekMessageA(&m, 0, 0, 0, 0); mark("Z:\\tmp\\ready", "1"); HANDLE run = 0; int base = -1;
  for (;;) {
    HANDLE f = CreateFileA("Z:\\tmp\\go", GENERIC_READ, FILE_SHARE_READ, 0, OPEN_EXISTING, 0, 0);
    if (f != INVALID_HANDLE_VALUE) {
      char t[600] = "", cmd[900]; DWORD n = 0; ReadFile(f, t, 599, &n, 0); CloseHandle(f); DeleteFileA("Z:\\tmp\\go"); t[n] = 0; while (n && t[n - 1] < 32) t[--n] = 0;
      n_ = 0; EnumWindows(count, 0); base = n_; BOOL con = !strncmp(t, "con", 3), bye = !strncmp(t, "bye", 3); if (bye) { EnumWindows(shut, 0); continue; }
      wsprintfA(cmd, con ? "cmd /k \"\"%s\"\"" : "\"%s\"", t + 4); STARTUPINFOA s = {sizeof s}; PROCESS_INFORMATION p; WCHAR wc[900], wt[100]; 
      MultiByteToWideChar(CP_UTF8, 0, cmd, -1, wc, 900); STARTUPINFOW sw = {sizeof sw}; if (con) { lstrcpyW(wt, L"Program"); sw.lpTitle = wt; }
      if (CreateProcessW(0, wc, 0, 0, FALSE, CREATE_NEW_CONSOLE, 0, L"C:\\app", &sw, &p)) { CloseHandle(p.hThread); run = p.hProcess; } else { char e[40]; wsprintfA(e, "fail %d", GetLastError()); mark("C:\\app\\.ended", e); }
    }
    if (run && WaitForSingleObject(run, 0) == WAIT_OBJECT_0) { DWORD x = 0; char e[40]; GetExitCodeProcess(run, &x); CloseHandle(run); run = 0; wsprintfA(e, "exit %u", x); mark("C:\\app\\.ended", e); }
    if (run && base >= 0) { n_ = 0; EnumWindows(count, 0); if (n_ > base) { base = -1; mark("C:\\app\\.open", "1"); } }
    Sleep(250);
  }
}
