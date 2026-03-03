// tcp_client.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>

#define PORT 8080
#define SIZE 1024

int main() {

    int sock;
    struct sockaddr_in server_addr;
    char buffer[SIZE];

    // Create socket
    sock = socket(AF_INET, SOCK_STREAM, 0);

    server_addr.sin_family = AF_INET;
    server_addr.sin_port = htons(PORT);
    server_addr.sin_addr.s_addr =
        inet_addr("127.0.0.1");

    // Connect to server
    connect(sock,
            (struct sockaddr*)&server_addr,
            sizeof(server_addr));

    // Send message
    strcpy(buffer, "Hello from Client");
    send(sock, buffer, SIZE, 0);

    // Receive reply
    recv(sock, buffer, SIZE, 0);
    printf("Server says: %s\n", buffer);

    close(sock);

    return 0;
}