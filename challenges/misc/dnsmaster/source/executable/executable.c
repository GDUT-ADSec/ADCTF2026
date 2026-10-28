#include <stdlib.h>
#include <stdio.h>

unsigned int SEED = 0xDEADBEEF;
char HINT[] = "Hint: random behaves differently on different platforms. Try Linux with glibc!\nIf your random result is 0x17871058 when your i=16, then you are correct.";

unsigned char check[] = {
    0xd6, 0x5a, 0x27, 0x70, 0x50, 0x00, 0x20, 0xdb, 0x4b,
    0x4a, 0x8d, 0x11, 0x7a, 0x6c, 0x78, 0xc2, 0x2f,
    0x3c, 0x7f, 0xfd, 0x0e, 0x45, 0xf8, 0x63, 0x04,
    0x81, 0x20, 0x5c, 0x6e, 0xfb, 0x2f, 0x55, 0xd6,
    0x00, 0x18, 0x1b, 0x0d, 0xb1, 0x18, 0xd2};

int main()
{
    unsigned char input = 0;
    int wrong = 0;
    srand(SEED);
    printf("Enter your code: ");
    for (int i = 0; i < 40; i++)
    {
        scanf("%c", &input);
        if ((input ^ (rand() & 0xFF)) != check[i])
        {
            wrong = 1;
        }
    }
    if (wrong)
    {
        printf("Wrong password!\n");
        return 1;
    }
    else
    {
        printf("Correct!");
        return 0;
    }
}