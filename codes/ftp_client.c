// ftp_client.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>

#define PORT 9000
#define SIZE 1024

int main() {

    int sock;
    struct sockaddr_in server_addr;
    char buffer[SIZE];

    sock = socket(AF_INET, SOCK_STREAM, 0);

    server_addr.sin_family = AF_INET;
    server_addr.sin_port = htons(PORT);
    server_addr.sin_addr.s_addr =
        inet_addr("127.0.0.1");

    connect(sock, (struct sockaddr*)&server_addr,
            sizeof(server_addr));

    printf("Enter filename to download: ");
    scanf("%s", buffer);

    send(sock, buffer, SIZE, 0);

    printf("\nFile Content:\n\n");

    while(recv(sock, buffer, SIZE, 0) > 0) {
        printf("%s", buffer);
        bzero(buffer, SIZE);
    }

    close(sock);

    return 0;
}