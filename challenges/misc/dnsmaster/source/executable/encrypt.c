#include <stdlib.h>
#include <stdio.h>

unsigned int SEED = 0xDEADBEEF;

char PASSWD[] = "7h15-15-7h3-p455w0rd-f0r-7h3-21p-4rch1v3";

int main()
{
    srand(SEED);
    for (int i = 0; i < 40; i++)
    {
        unsigned int r = rand();
        printf("0x%02x, ", PASSWD[i] ^ (r & 0xFF));
    }
    return 0;
}