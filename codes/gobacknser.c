// go_back_n_server.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <time.h>

#define PORT 8080
#define SIZE 1024

int main() {

    int sockfd;
    struct sockaddr_in server_addr, client_addr;
    char buffer[SIZE];
    socklen_t addr_size;

    int expected_seq = 0;

    srand(time(0));

    sockfd = socket(AF_INET, SOCK_DGRAM, 0);

    server_addr.sin_family = AF_INET;
    server_addr.sin_port = htons(PORT);
    server_addr.sin_addr.s_addr = INADDR_ANY;

    bind(sockfd, (struct sockaddr*)&server_addr, sizeof(server_addr));

    printf("Go-Back-N Server Started...\n");

    while(1) {

        addr_size = sizeof(client_addr);
        bzero(buffer, SIZE);

        recvfrom(sockfd, buffer, SIZE, 0,
                 (struct sockaddr*)&client_addr, &addr_size);

        int seq = atoi(buffer);

        printf("Received Packet: %d\n", seq);

        // Simulate random packet loss
        if(rand() % 5 == 0) {
            printf("Packet %d Lost (Simulated)\n\n", seq);
            continue;
        }

        if(seq == expected_seq) {
            printf("Sending ACK: %d\n\n", seq);
            sprintf(buffer, "%d", seq);

            sendto(sockfd, buffer, SIZE, 0,
                   (struct sockaddr*)&client_addr, addr_size);

            expected_seq++;
        }
        else {
            printf("Discarding Packet %d (Out of Order)\n\n", seq);
        }
    }

    close(sockfd);
    return 0;
}