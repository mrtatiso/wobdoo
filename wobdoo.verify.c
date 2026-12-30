/* A second check of the figures, in another language and by another method than wobdoo.audit.js: brute force.
   It writes every word of 2 and of 3 syllables, one by one, and adds up all the ways to draw each one.

   Build   cc -O3 -o verify test/wobdoo.verify.c -lm
   Run     node test/wobdoo.audit.js --print 3 | ./verify        difficulty 3. The 5th takes the longest.

   It reads the syllables of one difficulty (2 or 3 letters, a to z) and then what bits() says, as "quantity bits".
   It ends with an error if bits() says more than there is. MIT, see LICENSE. */
#include <ctype.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MOST 18252                       /* all the syllables of 2 or 3 letters that can exist */
static char syllable[MOST][4];
static int length[MOST], n;
static char exists[27 * 27 * 27];        /* by letters, 1 to 26; the third is 0 if there are only two */
static double after[27];                 /* chance of each syllable that may follow a final letter */

static int place(const char *s, int len) { return (s[0] * 27 + s[1]) * 27 + (len == 3 ? s[2] : 0); }

/* The chance of drawing this text cut into syllables of a, b and c letters (c = 0: only two). 0 if it can't be. */
static inline double drawn(const char *text, int a, int b, int c) {
  const char *second = text + a, *third = second + b;
  if (!exists[place(text, a)] || !exists[place(second, b)] || second[-1] == second[0]) return 0;
  double p = after[(int)second[-1]] / n;
  if (!c) return p;
  if (!exists[place(third, c)] || third[-1] == third[0]) return 0;
  return p * after[(int)third[-1]];
}

static void stop(const char *message, const char *what) { fprintf(stderr, "%s: %s\n", message, what); exit(2); }

int main(void) {
  char word[32];
  int first[27] = {0}, more;
  while ((more = scanf("%31s", word)) == 1 && isalpha((unsigned char)word[0])) {
    int len = (int)strlen(word);
    if (len < 2 || len > 3) stop("not 2 or 3 letters", word);
    for (int i = 0; i < len; i++) {
      if (word[i] < 'a' || word[i] > 'z') stop("not a to z", word);
      syllable[n][i] = (char)(word[i] - 'a' + 1);
    }
    if (exists[place(syllable[n], len)]) stop("repeated", word);
    exists[place(syllable[n], len)] = 1;
    first[(int)syllable[n][0]]++;
    length[n++] = len;
  }
  if (!n || more != 1) stop("missing", "syllables and then figures");
  for (int c = 1; c <= 26; c++) after[c] = n > first[c] ? 1.0 / (n - first[c]) : 0;

  /* the likeliest word of 2 and of 3 syllables */
  double top2 = 0, top3 = 0;
  char text[12] = {0};
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) {
    int a = length[i], ab = a + length[j];
    if (syllable[i][a - 1] == syllable[j][0]) continue;
    memcpy(text, syllable[i], 3);
    memcpy(text + a, syllable[j], 3);
    double p = ab == 5 ? drawn(text, 2, 3, 0) + drawn(text, 3, 2, 0) : drawn(text, a, length[j], 0);
    if (p > top2) top2 = p;
    char last = text[ab - 1];
    double alone = after[(int)text[a - 1]] * after[(int)last] / n;       /* 6 or 9 letters: only one way */
    for (int k = 0; k < n; k++) {
      if (syllable[k][0] == last) continue;
      memcpy(text + ab, syllable[k], 3);
      int letters = ab + length[k];
      p = letters == 7 ? drawn(text, 2, 2, 3) + drawn(text, 2, 3, 2) + drawn(text, 3, 2, 2)
        : letters == 8 ? drawn(text, 2, 3, 3) + drawn(text, 3, 2, 3) + drawn(text, 3, 3, 2) : alone;
      if (p > top3) top3 = p;
    }
  }
  double two = -log2(top2), three = -log2(top3);
  printf("%d syllables   word of 2: %.4f bits   word of 3: %.4f\n", n, two, three);

  /* every quantity, with the worst way to split it into words */
  int checked = 0, wrong = 0;
  do {
    int quantity = atoi(word);
    double says, real = INFINITY;
    if (quantity < 2 || scanf("%lf", &says) != 1) stop("not a figure", word);
    for (int threes = 0; threes * 3 <= quantity; threes++) {
      int left = quantity - threes * 3;
      if (left % 2 == 0) real = fmin(real, threes * three + left / 2 * two);
    }
    if (!checked) printf("%d syllables: bits() says %.1f, there are %.3f\n", quantity, says, real);
    if (!(says <= real + 1e-9)) { wrong++; printf("WRONG  %d: bits() says %.1f, there are %.3f\n", quantity, says, real); }
    checked++;
  } while (scanf("%31s", word) == 1);
  printf("%d quantities checked, %d wrong\n", checked, wrong);
  return wrong ? 1 : 0;
}
