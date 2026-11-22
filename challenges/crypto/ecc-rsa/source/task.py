from fastecdsa.curve import P521 as Curve
from Crypto.Util.number import bytes_to_long, isPrime
from os import urandom
from random import getrandbits


def gen_rsa_primes(G):
    urand = bytes_to_long(urandom(521 // 8))
    while True:
        s = getrandbits(521) ^ urand
        Q = s * G
        if isPrime(Q.x) and isPrime(Q.y):
            return Q.x, Q.y

m = bytes_to_long(flag)

ecc_p = Curve.p
a, b = Curve.a, Curve.b
G = Curve.G
Gx, Gy = G.x, G.y

e = 0x10001
p, q = gen_rsa_primes(G)
n = p * q
c = pow(m, e, n)

print(f"ecc_p = {hex(ecc_p)}")
print(f"a = {hex(a)}")
print(f"b = {hex(b)}")
print(f"Gx = {hex(Gx)}")
print(f"Gy = {hex(Gy)}")
print(f"e = {hex(e)}")
print(f"n = {hex(n)}")
print(f"c = {hex(c)}")

'''
ecc_p = 0x1ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff
a = 0x1fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc
b = 0x51953eb9618e1c9a1f929a21a0b68540eea2da725b99b315f3b8b489918ef109e156193951ec7e937b1652c0bd3bb1bf073573df883d2c34f1ef451fd46b503f00
Gx = 0xc6858e06b70404e9cd9e3ecb662395b4429c648139053fb521f828af606b4d3dbaa14b5e77efe75928fe1dc127a2ffa8de3348b3c1856a429bf97e7e31c2e5bd66
Gy = 0x11839296a789a3bc0045c8a5fb42c7d1bd998f54449579b446817afbd17273e662c97ee72995ef42640c550b9013fad0761353c7086a272c24088be94769fd16650
e = 0x10001
n = 0x2beb1bebd3ef2975d542faaba676bd0ae89f1dff8f650bd5553cd111043de9732377b7fc5125525420caa0bb4dc282f2474f9ae0f109f6c721bc950c450f1542061bb490115570677e2591b2bc5203b501b731836993941e2ae040a58494cfe76349cc849423ec6ac3d1b327dd6e9fee0d5eee2b9bc3b6159a2413fba505cad393d7
c = 0xff90bb461cebc3a14c496a2cbb91a8fd25441347ec7ad5bcc87f309817e1fc067c361f5e1b66ecdbe9f215b2290067c66330c486dd0ffa97c3475828007c93b51209a0fd1379badec55feba1e54c27ab30da091de9fd79add62c01350484a06ca92362ff6dbad3e668763835d28047ad6957eb8127763537c3d58f6fe20c210170b
'''