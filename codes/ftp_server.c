// ftp_server.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>

#define PORT 9000
#define SIZE 1024

int main() {

    int server_fd, new_socket;
    struct sockaddr_in address;
    char buffer[SIZE];
    FILE *fp;

    server_fd = socket(AF_INET, SOCK_STREAM, 0);

    address.sin_family = AF_INET;
    address.sin_port = htons(PORT);
    address.sin_addr.s_addr = INADDR_ANY;

    bind(server_fd, (struct sockaddr*)&address,
         sizeof(address));

    listen(server_fd, 5);

    printf("FTP Server Started...\n");

    new_socket = accept(server_fd, NULL, NULL);

    bzero(buffer, SIZE);

    // Receive filename
    recv(new_socket, buffer, SIZE, 0);

    printf("Client requested file: %s\n", buffer);

    fp = fopen(buffer, "r");

    if(fp == NULL) {
        strcpy(buffer, "File not found");
        send(new_socket, buffer, SIZE, 0);
    }
    else {
        while(fgets(buffer, SIZE, fp) != NULL) {
            send(new_socket, buffer, SIZE, 0);
            bzero(buffer, SIZE);
        }
        fclose(fp);
    }

    close(new_socket);
    close(server_fd);

    return 0;
}