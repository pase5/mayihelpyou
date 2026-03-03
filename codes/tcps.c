// tcp_server.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>

#define PORT 8080
#define SIZE 1024

int main() {

    int server_fd, new_socket;
    struct sockaddr_in address;
    char buffer[SIZE];
    int addrlen = sizeof(address);

    // Create socket
    server_fd = socket(AF_INET, SOCK_STREAM, 0);

    address.sin_family = AF_INET;
    address.sin_addr.s_addr = INADDR_ANY;
    address.sin_port = htons(PORT);

    // Bind
    bind(server_fd, (struct sockaddr*)&address,
         sizeof(address));

    // Listen
    listen(server_fd, 5);

    printf("TCP Server Started...\n");

    // Accept connection
    new_socket = accept(server_fd,
                        (struct sockaddr*)&address,
                        (socklen_t*)&addrlen);

    // Receive message
    recv(new_socket, buffer, SIZE, 0);
    printf("Client says: %s\n", buffer);

    // Send reply
    strcpy(buffer, "Hello from Server");
    send(new_socket, buffer, SIZE, 0);

    close(new_socket);
    close(server_fd);

    return 0;
}