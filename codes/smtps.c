// smtp_server_lab.c
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <unistd.h>
#include <arpa/inet.h>

#define PORT 2525
#define SIZE 1024

int main() {
    int server_sock, client_sock;
    struct sockaddr_in server, client;
    socklen_t len = sizeof(client);
    char buffer[SIZE];

    server_sock = socket(AF_INET, SOCK_STREAM, 0);

    server.sin_family = AF_INET;
    server.sin_port = htons(PORT);
    server.sin_addr.s_addr = INADDR_ANY;

    bind(server_sock, (struct sockaddr*)&server, sizeof(server));
    listen(server_sock, 1);

    printf("SMTP Server Running on Port %d...\n", PORT);

    client_sock = accept(server_sock, (struct sockaddr*)&client, &len);

    // Send Greeting
    strcpy(buffer, "220 Simple SMTP Server Ready\r\n");
    send(client_sock, buffer, strlen(buffer), 0);

    while (1) {
        memset(buffer, 0, SIZE);
        recv(client_sock, buffer, SIZE, 0);
        printf("Client: %s", buffer);

        if (strncmp(buffer, "HELO", 4) == 0)
            strcpy(buffer, "250 Hello\r\n");

        else if (strncmp(buffer, "MAIL FROM", 9) == 0)
            strcpy(buffer, "250 OK\r\n");

        else if (strncmp(buffer, "RCPT TO", 7) == 0)
            strcpy(buffer, "250 OK\r\n");

        else if (strncmp(buffer, "DATA", 4) == 0)
            strcpy(buffer, "354 End with .\r\n");

        else if (strcmp(buffer, ".\r\n") == 0)
            strcpy(buffer, "250 Message Received\r\n");

        else if (strncmp(buffer, "QUIT", 4) == 0) {
            strcpy(buffer, "221 Bye\r\n");
            send(client_sock, buffer, strlen(buffer), 0);
            break;
        }
        else
            strcpy(buffer, "500 Invalid Command\r\n");

        send(client_sock, buffer, strlen(buffer), 0);
    }

    close(client_sock);
    close(server_sock);
    return 0;
}