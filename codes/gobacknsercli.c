// go_back_n_client.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <sys/time.h>

#define PORT 8080
#define SIZE 1024
#define WINDOW_SIZE 4
#define TOTAL_PACKETS 10
#define TIMEOUT 3

int main() {

    int sockfd;
    struct sockaddr_in server_addr;
    char buffer[SIZE];
    socklen_t addr_size;

    sockfd = socket(AF_INET, SOCK_DGRAM, 0);

    server_addr.sin_family = AF_INET;
    server_addr.sin_port = htons(PORT);
    server_addr.sin_addr.s_addr = inet_addr("127.0.0.1");

    int base = 0;
    int next_seq = 0;

    struct timeval timeout;
    timeout.tv_sec = TIMEOUT;
    timeout.tv_usec = 0;

    setsockopt(sockfd, SOL_SOCKET, SO_RCVTIMEO,
               &timeout, sizeof(timeout));

    printf("Go-Back-N Client Started...\n");

    while(base < TOTAL_PACKETS) {

        // Send packets within window
        while(next_seq < base + WINDOW_SIZE &&
              next_seq < TOTAL_PACKETS) {

            sprintf(buffer, "%d", next_seq);
            printf("Sending Packet: %d\n", next_seq);

            sendto(sockfd, buffer, SIZE, 0,
                   (struct sockaddr*)&server_addr,
                   sizeof(server_addr));

            next_seq++;
        }

        // Wait for ACK
        addr_size = sizeof(server_addr);
        bzero(buffer, SIZE);

        int recv_status = recvfrom(sockfd, buffer, SIZE, 0,
                                   (struct sockaddr*)&server_addr,
                                   &addr_size);

        if(recv_status < 0) {
            // Timeout
            printf("\nTimeout! Resending from Packet %d\n\n", base);
            next_seq = base;
        }
        else {
            int ack = atoi(buffer);
            printf("Received ACK: %d\n\n", ack);
            base = ack + 1;
        }
    }

    printf("All packets sent successfully.\n");

    close(sockfd);
    return 0;
}