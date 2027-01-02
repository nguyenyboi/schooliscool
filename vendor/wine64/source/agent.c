// The little helper inside the 64-bit PC. Waits for the page to put a job on the second disk, unpacks it, and runs it. What the program saves goes back the same way.
#define _GNU_SOURCE
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <sys/mman.h>
#include <sys/sysinfo.h>
// The disk: the job's header, what comes back (from 1 MB), and the program with its files (from 32 MB).
#define OUT (1ll << 20)
#define IN (32ll << 20)
#include <ftw.h>
static char *b; static int d;
// What the program saves: every file is looked at each second, and sent once it has stopped changing.
struct seen { char *p; long long m, s, sent; int hit; } *T; static int N, round_; static FILE *L; static int any;
static int look(const char *p, const struct stat *q, int type, struct FTW *w) {
  if (type != FTW_F || q->st_size > 28 << 20) return 0; long long m = q->st_mtim.tv_sec * 1000000000ll + q->st_mtim.tv_nsec; int i; for (i = 0; i < N; i++) if (!strcmp(T[i].p, p)) break;
  if (i == N) { T = realloc(T, ++N * sizeof *T); T[i] = (struct seen){strdup(p), -1, 0, round_ ? -1 : m}; }
  if (T[i].m == m && T[i].s == q->st_size && T[i].sent != m) { T[i].sent = m; fprintf(L, "%s\n", p); any++; } T[i].m = m; T[i].s = q->st_size; return 0;
}
// Sends the listed files to the page as a tar.
static long long at; static size_t have; static void put(const void *p, size_t n) { const char *q = p; while (n) { size_t k = (1 << 20) - have; if (k > n) k = n; if (q) { memcpy(b + have, q, k); q += k; } else memset(b + have, 0, k); have += k; n -= k; if (have == 1 << 20) { if (at + have <= IN) pwrite(d, b, have, at); at += have; have = 0; } } }
static void send_back(int seq) {
  char p[5000]; long long n = 0; at = OUT + 4096 * 256; have = 0; FILE *l = fopen("/tmp/list", "r");
  while (fgets(p, 5000, l)) { p[strcspn(p, "\n")] = 0; int f = open(p, O_RDONLY); struct stat q; if (f < 0) continue; fstat(f, &q); const char *nm = p + 2; if (strlen(nm) > 99 || n + q.st_size + 2048 > IN - OUT - (2 << 20)) { close(f); continue; }
    char h[512] = ""; strcpy(h, nm); sprintf(h + 100, "0000644"); sprintf(h + 108, "0000000"); sprintf(h + 116, "0000000"); sprintf(h + 124, "%011llo", (long long)q.st_size); sprintf(h + 136, "%011llo", (long long)q.st_mtime); h[156] = '0'; memcpy(h + 257, "ustar\00000", 8); memset(h + 148, ' ', 8); unsigned z = 0; for (int i = 0; i < 512; i++) z += (unsigned char)h[i]; sprintf(h + 148, "%06o", z);
    put(h, 512); long long left = q.st_size; static char r[65536]; while (left > 0) { ssize_t k = read(f, r, left < 65536 ? left : 65536); if (k <= 0) { put(0, left); break; } put(r, k); left -= k; } put(0, -q.st_size & 511); n += 512 + (q.st_size + 511 & ~511ll); close(f); }
  fclose(l); put(0, 1024); n += 1024; if (have) put(0, (1 << 20) - have); memset(b, 0, 4096); sprintf(b, "BACK %d %lld\n", seq, n); pwrite(d, b, 4096, OUT);
}
int main(int c, char **v) {
  if (c > 1 && !strcmp(v[1], "zero")) { struct sysinfo i; sysinfo(&i); size_t n = i.freeram - (10 << 20); char *m = mmap(0, n, 3, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0); for (size_t k = 0; k < n; k += 4096) m[k] = 0; return 0; } // makes unused memory empty, so the snapshot packs small
  d = open("/dev/sdb", O_RDWR | O_DIRECT); posix_memalign((void **)&b, 4096, 1 << 20);
  for (;;) { if (pread(d, b, 4096, 0) == 4096 && !memcmp(b, "JOB ", 4)) break; usleep(250000); }
  long long size = 0; char how[32] = "", name[200] = ""; sscanf(b, "JOB %lld %31s %199[^\n]", &size, how, name);
  int p[2]; pipe(p); if (!fork()) { dup2(p[0], 0); close(p[1]); chdir("/files"); execl("/bin/busybox", "tar", "x", NULL); _exit(1); }
  close(p[0]); for (long long at = IN, left = size; left > 0;) { ssize_t k = pread(d, b, 1 << 20, at); if (k <= 0) break; ssize_t use = k < left ? k : left; write(p[1], b, use); at += k; left -= use; } close(p[1]); wait(0);
  chdir("/files"); nftw(".", look, 8, FTW_PHYS); round_ = 1;
  FILE *g = fopen("/tmp/go.new", "w"); fprintf(g, "%s %s\n", how, name); fclose(g); rename("/tmp/go.new", "/tmp/go");
  for (int n = 1;;) { sleep(1); any = 0; L = fopen("/tmp/list", "w"); nftw(".", look, 8, FTW_PHYS); fclose(L); if (any) send_back(n++); }
}
