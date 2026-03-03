// selective_repeat_server.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <time.h>

#define PORT 9090
#define SIZE 1024
#define WINDOW_SIZE 4

int main() {

    int sockfd;
    struct sockaddr_in server_addr, client_addr;
    char buffer[SIZE];
    socklen_t addr_size;

    int received[100] = {0};   // store received packets

    srand(time(0));

    sockfd = socket(AF_INET, SOCK_DGRAM, 0);

    server_addr.sin_family = AF_INET;
    server_addr.sin_port = htons(PORT);
    server_addr.sin_addr.s_addr = INADDR_ANY;

    bind(sockfd, (struct sockaddr*)&server_addr, sizeof(server_addr));

    printf("Selective Repeat Server Started...\n");

    while(1) {

        addr_size = sizeof(client_addr);
        bzero(buffer, SIZE);

        recvfrom(sockfd, buffer, SIZE, 0,
                 (struct sockaddr*)&client_addr, &addr_size);

        int seq = atoi(buffer);

        printf("Received Packet: %d\n", seq);

        // Simulate packet loss
        if(rand() % 5 == 0) {
            printf("Packet %d Lost (Simulated)\n\n", seq);
            continue;
        }

        if(received[seq] == 0) {
            received[seq] = 1;
            printf("Stored Packet %d\n", seq);
        }

        // Send ACK for that specific packet
        sprintf(buffer, "%d", seq);
        sendto(sockfd, buffer, SIZE, 0,
               (struct sockaddr*)&client_addr, addr_size);

        printf("Sent ACK: %d\n\n", seq);
    }

    close(sockfd);
    return 0;
}