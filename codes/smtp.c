// smtp_client_lab.c
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <unistd.h>
#include <arpa/inet.h>

#define PORT 2525
#define SIZE 1024

int main() {
    int sock;
    struct sockaddr_in server;
    char buffer[SIZE];

    sock = socket(AF_INET, SOCK_STREAM, 0);

    server.sin_family = AF_INET;
    server.sin_port = htons(PORT);
    server.sin_addr.s_addr = inet_addr("127.0.0.1");

    connect(sock, (struct sockaddr*)&server, sizeof(server));

    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    // HELO
    strcpy(buffer, "HELO localhost\r\n");
    send(sock, buffer, strlen(buffer), 0);
    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    // MAIL FROM
    strcpy(buffer, "MAIL FROM:<a@a.com>\r\n");
    send(sock, buffer, strlen(buffer), 0);
    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    // RCPT TO
    strcpy(buffer, "RCPT TO:<b@b.com>\r\n");
    send(sock, buffer, strlen(buffer), 0);
    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    // DATA
    strcpy(buffer, "DATA\r\n");
    send(sock, buffer, strlen(buffer), 0);
    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    // Message
    strcpy(buffer, "This is test mail\r\n.\r\n");
    send(sock, buffer, strlen(buffer), 0);
    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    // QUIT
    strcpy(buffer, "QUIT\r\n");
    send(sock, buffer, strlen(buffer), 0);
    recv(sock, buffer, SIZE, 0);
    printf("Server: %s", buffer);

    close(sock);
    return 0;
}