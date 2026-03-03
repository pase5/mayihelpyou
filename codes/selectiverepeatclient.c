// selective_repeat_client.c

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <sys/time.h>

#define PORT 9090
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
    int acked[TOTAL_PACKETS] = {0};

    struct timeval timeout;
    timeout.tv_sec = TIMEOUT;
    timeout.tv_usec = 0;

    setsockopt(sockfd, SOL_SOCKET, SO_RCVTIMEO,
               &timeout, sizeof(timeout));

    printf("Selective Repeat Client Started...\n");

    while(base < TOTAL_PACKETS) {

        // Send packets inside window
        for(int i = base;
            i < base + WINDOW_SIZE && i < TOTAL_PACKETS;
            i++) {

            if(!acked[i]) {
                sprintf(buffer, "%d", i);
                printf("Sending Packet: %d\n", i);

                sendto(sockfd, buffer, SIZE, 0,
                       (struct sockaddr*)&server_addr,
                       sizeof(server_addr));
            }
        }

        // Receive ACK
        addr_size = sizeof(server_addr);
        bzero(buffer, SIZE);

        int recv_status = recvfrom(sockfd, buffer, SIZE, 0,
                                   (struct sockaddr*)&server_addr,
                                   &addr_size);

        if(recv_status < 0) {
            printf("Timeout! Resending unacked packets...\n\n");
        }
        else {
            int ack = atoi(buffer);
            printf("Received ACK: %d\n\n", ack);
            acked[ack] = 1;

            // Slide window forward
            while(acked[base] && base < TOTAL_PACKETS) {
                base++;
            }
        }
    }

    printf("All packets sent successfully.\n");

    close(sockfd);
    return 0;
}