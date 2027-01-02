// The little helper inside the 64-bit PC. Waits for the page to put a job on the second disk, unpacks it onto the C: drive, and starts it. What changes on the C: drive goes back the same way.
#define _GNU_SOURCE
#include <fcntl.h>
#include <ftw.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <sys/sysinfo.h>
#include <sys/wait.h>
// The disk: the job's header, what the page asks for (8 KB), the list of windows (64 KB), what comes back (from 1 MB), and the program with its files (from 32 MB).
#define CMD 8192
#define WINS 65536
#define OUT (1ll << 20)
#define IN (32ll << 20)
static char *b; static int d;
// Every file is looked at each second, and sent once it has stopped changing. Gone twice in a row means deleted.
struct seen { char *p; long long m, s, sent; int at, gone; struct seen *next; } *T[4096]; static int round_, any; static FILE *L, *G;
static struct seen *find(const char *p, int *made) { unsigned h = 5381; for (const char *c = p; *c; c++) h = h * 33 + (unsigned char)*c; struct seen *s; for (s = T[h % 4096]; s; s = s->next) if (!strcmp(s->p, p)) return s; s = calloc(1, sizeof *s); s->p = strdup(p); s->next = T[h % 4096]; T[h % 4096] = s; *made = 1; return s; }
static int look(const char *p, const struct stat *q, int type, struct FTW *w) {
  if (w->level == 1 && !strcasecmp(p + 2, "windows")) return FTW_SKIP_SUBTREE; if (!w->level || type != FTW_F && type != FTW_D) return FTW_CONTINUE;
  if (!strncmp(p, "./sic", 5) && strncmp(p, "./sic/ask", 9) && strcmp(p, "./sic/ended") && strcmp(p, "./sic/paper")) return FTW_CONTINUE;
  long long m = type == FTW_D ? 1 : q->st_mtim.tv_sec * 1000000000ll + q->st_mtim.tv_nsec, z = type == FTW_D ? 0 : q->st_size; int made = 0; struct seen *s = find(p, &made); if (made) { s->m = -1; s->sent = round_ ? -1 : m; } s->at = round_; s->gone = 0;
  if (s->m == m && s->s == z && s->sent != m) { s->sent = m; if (z <= 28 << 20) { fprintf(L, "%s%s\n", p, type == FTW_D ? "/" : ""); any++; } } s->m = m; s->s = z; return FTW_CONTINUE;
}
// Files in C:\windows that Test OS knows about. They're only checked for being there.
static void watch(void) { char p[500]; FILE *f = fopen("sic/watch", "r"); if (!f) return; while (fgets(p, 500, f)) { p[strcspn(p, "\n")] = 0; struct stat q; if (!*p || stat(p, &q)) continue; int made = 0; char t[510]; sprintf(t, "./%s", p); find(t, &made)->at = round_; } fclose(f); }
static long long at; static size_t have; static void put(const void *p, size_t n) { const char *q = p; while (n) { size_t k = (1 << 20) - have; if (k > n) k = n; if (q) { memcpy(b + have, q, k); q += k; } else memset(b + have, 0, k); have += k; n -= k; if (have == 1 << 20) { if (at + have <= IN) pwrite(d, b, have, at); at += have; have = 0; } } }
// Sends the listed files to the page as a tar. Folders end with a /, and .gone lists what was deleted.
static void send_back(int seq) {
  char p[5000]; long long n = 0; at = OUT + 4096 * 256; have = 0; FILE *l = fopen("/tmp/list", "r");
  while (fgets(p, 5000, l)) {
    p[strcspn(p, "\n")] = 0; int k = strlen(p), dir = p[k - 1] == '/', f = open(p, O_RDONLY); struct stat q; if (f < 0) continue; fstat(f, &q); if (dir) q.st_size = 0; const char *nm = !strncmp(p, "./", 2) ? p + 2 : ".gone", *cut = nm; int len = strlen(nm);
    if (len > 99) { cut = nm + len - 100; while (*cut && *cut != '/') cut++; if (!*cut || cut - nm > 154) { close(f); continue; } cut++; } if (n + q.st_size + 2048 > IN - OUT - (2 << 20)) { close(f); continue; }
    char h[512] = ""; strcpy(h, cut); if (cut > nm) memcpy(h + 345, nm, cut - nm - 1); sprintf(h + 100, "0000644"); sprintf(h + 108, "0000000"); sprintf(h + 116, "0000000"); sprintf(h + 124, "%011llo", (long long)q.st_size); sprintf(h + 136, "%011llo", (long long)q.st_mtime); h[156] = dir ? '5' : '0'; memcpy(h + 257, "ustar\00000", 8); memset(h + 148, ' ', 8); unsigned z = 0; for (int i = 0; i < 512; i++) z += (unsigned char)h[i]; sprintf(h + 148, "%06o", z);
    put(h, 512); long long left = q.st_size; static char r[65536]; while (left > 0) { ssize_t g = read(f, r, left < 65536 ? left : 65536); if (g <= 0) { put(0, left); break; } put(r, g); left -= g; } put(0, -q.st_size & 511); n += 512 + (q.st_size + 511 & ~511ll); close(f); }
  fclose(l); put(0, 1024); n += 1024; if (have) put(0, (1 << 20) - have); memset(b, 0, 4096); sprintf(b, "BACK %d %lld\n", seq, n); pwrite(d, b, 4096, OUT);
}
// The quick part, several times a second: what the page asks for goes in, the list of windows goes out.
static void quick(void) {
  static char cmd[8192]; static long long was; static int seq; if (pread(d, b, 8192, CMD) == 8192 && memcmp(b, cmd, 8192)) { memcpy(cmd, b, 8192); int f = open("sic/cmd", O_WRONLY | O_CREAT, 0644); write(f, cmd, strnlen(cmd, 8192)); ftruncate(f, strnlen(cmd, 8192)); close(f); }
  struct stat q; if (stat("sic/wins", &q) || !q.st_size) return; long long m = q.st_mtim.tv_sec * 1000000000ll + q.st_mtim.tv_nsec; if (m == was) return; int f = open("sic/wins", O_RDONLY); memset(b, 0, 36864); int n = read(f, b + 32, 36000); close(f); if (n < 2 || b[32 + n - 2] != '.') return; was = m; sprintf(b, "WINS %d %d\n", ++seq, n); pwrite(d, b, 36864, WINS);
}
int main(int c, char **v) {
  if (c > 1 && !strcmp(v[1], "zero")) { struct sysinfo i; sysinfo(&i); size_t n = i.freeram - (10 << 20); char *m = mmap(0, n, 3, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0); for (size_t k = 0; k < n; k += 4096) m[k] = 0; return 0; } // makes unused memory empty, so the snapshot packs small
  d = open("/dev/sdb", O_RDWR | O_DIRECT); posix_memalign((void **)&b, 4096, 1 << 20); chdir("/wine/drive_c");
  for (;;) { if (pread(d, b, 4096, 0) == 4096 && !memcmp(b, "JOB ", 4)) break; usleep(250000); }
  long long size = 0; sscanf(b, "JOB %lld", &size); int p[2]; pipe(p); if (!fork()) { dup2(p[0], 0); close(p[1]); execl("/bin/busybox", "tar", "x", NULL); _exit(1); }
  close(p[0]); for (long long at = IN, left = size; left > 0;) { ssize_t k = pread(d, b, 1 << 20, at); if (k <= 0) break; ssize_t use = k < left ? k : left; write(p[1], b, use); at += k; left -= use; } close(p[1]); wait(0);
  L = fopen("/tmp/list", "w"); nftw(".", look, 16, FTW_PHYS | FTW_ACTIONRETVAL); fclose(L); watch(); rename("sic/start", "sic/go");
  for (int n = 1, i = 1;; i++) {
    usleep(150000); quick(); if (i % 7) continue; round_++; any = 0; L = fopen("/tmp/list", "w"); nftw(".", look, 16, FTW_PHYS | FTW_ACTIONRETVAL); watch(); G = 0;
    for (int k = 0; k < 4096; k++) for (struct seen *s = T[k]; s; s = s->next) if (s->at != round_ && s->gone < 2 && ++s->gone == 2) { if (!G) G = fopen("/tmp/gone", "w"); fprintf(G, "%s\n", s->p + 2); s->m = s->sent = -1; } if (G) { fclose(G); fprintf(L, "/tmp/gone\n"); any++; } fclose(L); if (any) send_back(n++);
  }
}
