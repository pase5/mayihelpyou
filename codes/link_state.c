// link_state.c

#include <stdio.h>

#define MAX 10
#define INF 999

int main() {

    int n;
    int cost[MAX][MAX];
    int dist[MAX];
    int visited[MAX];
    int i, j, u, min;

    printf("Enter number of nodes: ");
    scanf("%d", &n);

    printf("Enter cost matrix:\n");

    for(i = 0; i < n; i++) {
        for(j = 0; j < n; j++) {
            scanf("%d", &cost[i][j]);

            if(cost[i][j] == 0 && i != j)
                cost[i][j] = INF;
        }
    }

    int source;
    printf("Enter source node: ");
    scanf("%d", &source);

    // Initialize
    for(i = 0; i < n; i++) {
        dist[i] = cost[source][i];
        visited[i] = 0;
    }

    visited[source] = 1;
    dist[source] = 0;

    // Dijkstra's Algorithm
    for(i = 1; i < n; i++) {

        min = INF;

        for(j = 0; j < n; j++) {
            if(!visited[j] && dist[j] < min) {
                min = dist[j];
                u = j;
            }
        }

        visited[u] = 1;

        for(j = 0; j < n; j++) {
            if(!visited[j] &&
               dist[j] > dist[u] + cost[u][j]) {
                dist[j] = dist[u] + cost[u][j];
            }
        }
    }

    printf("\nShortest Path from Node %d:\n", source);

    for(i = 0; i < n; i++) {
        printf("To %d -> %d\n", i, dist[i]);
    }

    return 0;
}