#include <stdio.h>
#include <string.h>
#include <time.h>
#include <sys/socket.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <stdlib.h>

int main() {
    char *ip = "127.0.0.100";
    int port = 5578, x = 0;

    srand(time(0));

    int sockfd;
    struct sockaddr_in server_addr, client_addr;
    char buffer[1024];
    socklen_t addr_size;

    sockfd = socket(AF_INET, SOCK_DGRAM, 0);

    memset(&server_addr, '\0', sizeof(server_addr));
    server_addr.sin_family = AF_INET;
    server_addr.sin_port = htons(port);
    server_addr.sin_addr.s_addr = inet_addr(ip);

    bind(sockfd, (struct sockaddr*)&server_addr, sizeof(server_addr));

    while(1) {
        bzero(buffer, 1024);
        addr_size = sizeof(client_addr);

        recvfrom(sockfd, buffer, 1024, 0,
                 (struct sockaddr*)&client_addr, &addr_size);

        if(atoi(buffer) != x)
            printf("Server: Received packet %s\n", buffer);
        else
            printf("Server: Duplicate packet %s\n", buffer);

        x = atoi(buffer);

        sleep(1);

        if(rand() % 2 == 0) {
            printf("Server: Sending ACK %s\n", buffer);
            sendto(sockfd, buffer, 1024, 0,
                   (struct sockaddr*)&client_addr, sizeof(client_addr));
        }
    }
}