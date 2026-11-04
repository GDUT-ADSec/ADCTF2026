; ============================================================================
;  RECHECK.COM
;  Tool       : COMlift v0.4.2  (16-bit x86 recovery mode)
;  Build      : COMLIFT-0.4.2-20261029
;  Signature  : 0x434F4D4C  ("COML")
;  Input      : RECHECK.COM  [766 bytes, DOS COM]
;  Sample era : 1992-03-14 / MS-DOS 5.0 / 386-class PC
;  Source     : 3.5" 1.44MB floppy image, lab machine LAB386
;  Syntax     : NASM-compatible reconstruction (bits 16 / org 100h)
;  Analysis   : 2026-10-29 03:14:07 UTC
;  Confidence : 92.4%
;  Status     : DEFANGED STATIC ARTIFACT -- DO NOT EXECUTE
; ----------------------------------------------------------------------------
;  Recovered  : sandbox guard, entry point, file enumeration, record builder
;  Unresolved : host payload buffer (runtime data, not present in sample)
;  Note       : pseudo-C comments added by the analyst for readability
; ============================================================================

bits 16
org 100h

; ---------------------------------------------------------------------------
; start
;
; C:
;   print_banner();
;   set_dta(dta);
;   if (!find_first("*.TXT")) return;
;   do {
;       key = hash_name(dta.name);
;       if (already_infected(dta.name)) continue;
;       read_host_data();
;       build_record(key);
;       append(dta.name, record, 61);
;   } while (find_next());
; ---------------------------------------------------------------------------
start:
    push ds
    pop es                      ; COM: make ES == DS for rep movs/stos

    ; -----------------------------------------------------------------------
    ; sandbox guard
    ;
    ; The reconstructed sample refuses to run unless the current directory
    ; contains a deliberate marker file: SBX.MRK, first four bytes "SBX1".
    ; No marker -> print a message and exit without touching any file.
    ;
    ; This is a safety interlock for the CTF reconstruction.  Do not remove
    ; it when assembling or testing the listing.
    ; -----------------------------------------------------------------------
    mov dx, sandbox_marker
    mov ax, 3D00h
    int 21h
    jc no_sandbox
    mov bx, ax

    mov dx, tail
    mov cx, 4
    mov ah, 3Fh
    int 21h
    jc sandbox_read_fail

    mov ah, 3Eh
    int 21h

    mov si, tail
    mov di, sandbox_magic
    mov cx, 4
    repe cmpsb
    jne no_sandbox

sandbox_ok:
    mov dx, banner
    mov ah, 09h
    int 21h

    mov dx, dta
    mov ah, 1Ah
    int 21h

    mov dx, pattern
    mov cx, 0
    mov ah, 4Eh
    int 21h
    jc exit

find_loop:
    mov si, dta + 1Eh
    call hash_name
    mov [cur_key], ax

    mov dx, dta + 1Eh
    mov ax, 3D02h
    int 21h
    jc next_file
    mov [handle], ax

    ; seek to end: DX:AX = file size
    mov bx, [handle]
    mov ax, 4202h
    xor cx, cx
    xor dx, dx
    int 21h
    jc close_file

    cmp dx, 0
    jne do_infect               ; > 64K, skip the tail check
    cmp ax, 61
    jb do_infect                ; too small to contain a record

    ; seek to size - 61 (start of the last record)
    sub ax, 61
    mov dx, ax
    xor cx, cx
    mov ax, 4200h
    mov bx, [handle]
    int 21h

    ; read the 4-byte magic
    mov bx, [handle]
    mov dx, tail
    mov cx, 4
    mov ah, 3Fh
    int 21h
    jc close_file

    mov si, tail
    mov di, magic
    mov cx, 4
    repe cmpsb
    je close_file               ; already infected

do_infect:
    ; seek back to end before appending
    mov bx, [handle]
    mov ax, 4202h
    xor cx, cx
    xor dx, dx
    int 21h

    call read_host_data
    call build_record

    mov bx, [handle]
    mov dx, record_buf
    mov cx, record_len
    mov ah, 40h
    int 21h

close_file:
    mov bx, [handle]
    mov ah, 3Eh
    int 21h

next_file:
    mov ah, 4Fh
    int 21h
    jnc find_loop

exit:
    mov ax, 4C00h
    int 21h

; ---------------------------------------------------------------------------
; sandbox guard failure paths
; ---------------------------------------------------------------------------
sandbox_read_fail:
    mov ah, 3Eh
    int 21h
no_sandbox:
    mov dx, sandbox_msg
    mov ah, 09h
    int 21h
    mov ax, 4C01h
    int 21h

; ---------------------------------------------------------------------------
; hash_name
;
; C:
;   uint16_t key = 0x1337;
;   for (char *p = name; *p; p++)
;       key = key * 2 + tolower(*p);
;   return key;
;
; input : SI -> ASCIIZ filename
; output: AX = 16-bit key
;
; note: DOS DTA names are 8.3 uppercase; to_lower() is applied before hashing,
;       so CHECKIN.TXT is hashed as checkin.txt.
; ---------------------------------------------------------------------------
hash_name:
    mov bx, 1337h
.loop:
    lodsb
    test al, al
    jz .done
    call to_lower
    xor ah, ah
    mov cx, ax
    shl bx, 1
    add bx, cx
    jmp .loop
.done:
    mov ax, bx
    ret

; ---------------------------------------------------------------------------
; to_lower: ASCII A-Z -> a-z, everything else unchanged
; ---------------------------------------------------------------------------
to_lower:
    cmp al, 'A'
    jb .ret
    cmp al, 'Z'
    ja .ret
    add al, 20h
.ret:
    ret

; ---------------------------------------------------------------------------
; read_host_data
;
; C:
;   memset(host_buf, 0, 32);
;   fd = open("FLAG.TXT", O_RDONLY);
;   if (fd) { read(fd, host_buf, 32); close(fd); }
;
; The sample read a host-side file before building its check-in
; record.  The file itself is not part of this listing.
; ---------------------------------------------------------------------------
read_host_data:
    mov di, host_buf
    mov cx, 32
    xor al, al
    rep stosb

    mov dx, flag_file
    mov ax, 3D00h
    int 21h
    jc .ret

    mov bx, ax
    mov dx, host_buf
    mov cx, 32
    mov ah, 3Fh
    int 21h

    mov ah, 3Eh
    int 21h
.ret:
    ret

; ---------------------------------------------------------------------------
; build_record
;
; record[0..3] = "RCIN"
; record[4]    = 56
; record[5..]  = XOR(plain, key)
;
; plain = "checkin|host=LAB386|" + host_buf[32] + "|end"
;
; note: the key is not serialized in the record; it is recomputed from the
;       filename (or recovered from the known plaintext prefix).
;
; C:
;   memcpy(record, "RCIN", 4);
;   record[4] = 56;
;   memcpy(plain, "checkin|host=LAB386|", 20);
;   memcpy(plain + 20, host_buf, 32);
;   memcpy(plain + 52, "|end", 4);
;   for (i = 0; i < 56; i++)
;       record[5 + i] = plain[i] ^ ((key >> (8 * (i & 1))) & 0xFF);
; ---------------------------------------------------------------------------
build_record:
    mov si, magic
    mov di, record_buf
    mov cx, 4
    rep movsb

    mov byte [record_buf + 4], 56

    mov si, prefix
    mov di, plain_buf
    mov cx, prefix_len
    rep movsb

    mov si, host_buf
    mov cx, 32
    rep movsb

    mov si, suffix
    mov cx, suffix_len
    rep movsb

    mov si, plain_buf
    mov di, record_buf + 5
    mov cx, 56
    mov bx, [cur_key]
.enc:
    lodsb
    xor al, bl
    stosb
    rol bx, 8
    loop .enc

    ret

; ---------------------------------------------------------------------------
; data
; ---------------------------------------------------------------------------
banner          db "RECHECK.COM v1.0  (c) 1992", 13, 10, "$"
sandbox_marker  db "SBX.MRK", 0
sandbox_magic   db "SBX1"
sandbox_msg     db "SANDBOX NOT FOUND", 13, 10, "$"
pattern         db "*.TXT", 0
magic           db "RCIN"
prefix          db "checkin|host=LAB386|"
prefix_len      equ $ - prefix
suffix          db "|end"
suffix_len      equ $ - suffix
flag_file       db "FLAG.TXT", 0

cur_key         dw 0
handle          dw 0
tail            db 4 dup(0)
host_buf        times 32 db 0
plain_buf       times 56 db 0
record_buf      times 61 db 0
record_len      equ $ - record_buf
dta             times 128 db 0

; ============================================================================
; end of reconstruction
; ============================================================================
