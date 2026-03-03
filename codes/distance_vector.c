// distance_vector.c

#include <stdio.h>

#define MAX 10
#define INF 999

int main() {

    int n;                      // number of nodes
    int cost[MAX][MAX];         // cost matrix
    int dist[MAX][MAX];         // distance vector
    int i, j, k;

    printf("Enter number of nodes: ");
    scanf("%d", &n);

    printf("Enter cost matrix:\n");

    for(i = 0; i < n; i++) {
        for(j = 0; j < n; j++) {
            scanf("%d", &cost[i][j]);

            // If no direct path, use INF
            if(cost[i][j] == 0 && i != j)
                cost[i][j] = INF;

            dist[i][j] = cost[i][j];
        }
    }

    // Distance Vector Algorithm
    for(k = 0; k < n; k++) {
        for(i = 0; i < n; i++) {
            for(j = 0; j < n; j++) {

                if(dist[i][j] > dist[i][k] + dist[k][j]) {
                    dist[i][j] = dist[i][k] + dist[k][j];
                }
            }
        }
    }

    printf("\nFinal Distance Vector Table:\n");

    for(i = 0; i < n; i++) {
        printf("\nRouter %d:\n", i);
        for(j = 0; j < n; j++) {
            printf("To %d -> %d\n", j, dist[i][j]);
        }
    }

    return 0;
}