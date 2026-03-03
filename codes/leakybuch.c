#include <stdio.h>
#include <stdlib.h>

int main() {

    int bucket_size, output_rate;
    int n, i;
    int incoming, bucket_content = 0;

    printf("Enter Bucket Size: ");
    scanf("%d", &bucket_size);

    printf("Enter Output Rate: ");
    scanf("%d", &output_rate);

    printf("Enter number of time intervals: ");
    scanf("%d", &n);

    for(i = 1; i <= n; i++) {

        printf("\nEnter incoming packets at time %d: ", i);
        scanf("%d", &incoming);

        // Add incoming packets
        bucket_content += incoming;

        if(bucket_content > bucket_size) {
            printf("Bucket Overflow! %d packets discarded\n",
                   bucket_content - bucket_size);
            bucket_content = bucket_size;
        }

        printf("Packets in bucket before leak: %d\n",
               bucket_content);

        // Leak packets
        if(bucket_content < output_rate)
            bucket_content = 0;
        else
            bucket_content -= output_rate;

        printf("Packets in bucket after leak: %d\n",
               bucket_content);
    }

    return 0;
}