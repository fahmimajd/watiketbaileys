# 55: Lawet Kebumen, Phase 6B performance

[Implementation](53-LAWET-PHASE-6B-IMPLEMENTATION.md) · [Validation and decisions](54-LAWET-PHASE-6B-VALIDATION.md) · Raw samples: [Phase 6A](phase-6b/before/performance.json), [Phase 6B](phase-6b/after/performance.json)

**Keep guarded route splitting for transfer savings, not a runtime speedup.** On `candidate-nY7XN2`, cold Login fetched 541,119 fewer application bytes (23.4%), and a cold ticket fetched 541,118 fewer (23.1%). Dashboard and Contacts paid a first-visit readiness cost; the largest median increase was 221.1 ms on cold Dashboard. All emitted JS grew: splitting defers code rather than removing it.

## Script and stylesheet bytes

Node 24.13.0, Vite 8.4.1 production builds, default Node `gzipSync` per file. See [before](phase-6b/before/entry-assets.json) and [after](phase-6b/after/entry-assets.json) for filenames and SHA-256, including the deferred chunks. These sizes are not measured compressed wire bytes.

| Asset set | Before raw B | After raw B | Before gzip B | After gzip B |
| --- | ---: | ---: | ---: | ---: |
| Linked JS | 2,293,259 | 1,752,140 | 582,031 | 441,171 |
| Linked CSS | 14,821 | 14,821 | 3,089 | 3,089 |
| All JS emitted | 2,329,170 | 2,342,141 | 591,553 | 602,550 |

Linked JS is down 541,119 B raw (23.6%) and 140,860 B gzip (24.2%). Summing all emitted JS adds 12,971 raw and 10,997 gzip bytes. Dashboard (374,010 raw / 98,191 gzip B) and Queues (121,047 / 31,789 B) are the largest new route chunks. The entry still exceeds Vite’s 500 kB warning threshold, which is unchanged.

## Cold and first in-app loads

Browser Resource Timing `transferSize` counts uncompressed loopback bodies and browser-estimated headers. HTML + JS/CSS transfer was constant over all seven samples on each build. Total transfer includes other recorded resources and is shown as a range where samples varied. The last two rows count application assets only.

| Visit | Phase 6A app B | Phase 6B app B | Phase 6A total B | Phase 6B total B |
| --- | ---: | ---: | ---: | ---: |
| Cold Login | 2,309,766 | 1,768,647 | 2,316,124–2,320,612 | 1,775,005–1,779,493 |
| Cold Dashboard | 2,345,977 | 2,185,293 | 2,354,826–2,407,370 | 2,246,686 |
| Cold Contacts | 2,345,977 | 1,820,173 | 2,410,567 | 1,884,763 |
| Cold ticket `/tickets/101` | 2,345,977 | 1,804,859 | 2,421,504–2,425,678 | 1,880,386–1,884,560 |
| First Dashboard → Contacts, incremental | 0 | 10,646 | — | — |
| Cold Dashboard plus first Contacts | 2,345,977 | 2,195,939 | — | — |

The first in-app Contacts transfer is 5,081 B for Contacts and 5,565 B for a shared list chunk. Dashboard already loaded the shared table chunk. The two-visit total remains 150,038 B lower than baseline. Other deferred pages were checked for parity, not benchmarked for timing.

| Signal, ms (median / p95) | Phase 6A | Phase 6B |
| --- | ---: | ---: |
| Login ready | 1,286.8 / 1,315.7 | 1,173.8 / 1,259.2 |
| Dashboard ready | 686.3 / 779.5 | 907.4 / 953.0 |
| Contacts ready | 1,682.0 / 1,770.5 | 1,738.3 / 2,099.3 |
| Ticket ready | 1,718.8 / 1,965.9 | 1,715.1 / 1,793.6 |
| First in-app Contacts ready | 1,029.2 / 1,091.3 | 1,139.4 / 1,221.8 |
| Login first contentful paint | 1,360 / 1,408 | 1,244 / 1,324 |
| Dashboard first contentful paint | 740 / 872 | 692 / 752 |
| Contacts first contentful paint | 728 / 804 | 684 / 904 |
| Ticket first contentful paint | 924 / 1,192 | 940 / 1,156 |

Ready is the first observed heading, fixture contact row or ticket bubble, not full usability. First contentful paint can occur before the page is ready. Login was 113.0 ms earlier at the median; cold Dashboard, cold Contacts and first in-app Contacts were 221.1, 56.3 and 110.2 ms later. Cold Contacts p95 was 328.8 ms later. Retain splitting for the eager Login and ticket transfer savings, including the smaller two-visit Dashboard/Contacts total despite the additional requests. DOMContentLoaded, load and per-visit root commits are in the raw samples.

## Updates, heap and lifecycle

| Workload (median / p95) | Phase 6A | Phase 6B |
| --- | ---: | ---: |
| Own-message append, ms | 628.9 / 795.4 | 646.0 / 871.4 |
| Contact socket row update, ms | 493.5 / 690.7 | 481.5 / 639.8 |
| Unsent composer typing, ms | 59.3 / 89.5 | 74.6 / 88.9 |
| Root commits per append | 3 / 3 | 3 / 3 |
| Root commits per contact update | 1 / 1 | 1 / 1 |
| Root commits per typing sample | 7 / 7 | 7 / 7 |
| Conversation heap after paging, MiB | 40.6 / 40.7 | 39.3 / 39.3 |
| Contacts heap after paging, MiB | 48.1 / 48.3 | 46.8 / 46.9 |
| Dashboard heap before cycles, MiB | 48.5 / 48.6 | 47.8 / 47.9 |
| Dashboard heap after cycles and reconnect, MiB | 23.9 / 24.0 | 23.3 / 23.4 |

Long-task counts were two per append and one per contact update at the median and p95 on both builds. Total observed long-task duration per append was 579 / 774 ms before and 606 / 845 ms after; per contact update it was 431 / 619 ms before and 431 / 592 ms after. Mixed timings and unchanged root commit counts do not establish a runtime speedup. Heap is post-CDP-GC JavaScript used heap, not process memory. The median heap fell by 24.6 MiB before and 24.5 MiB after the change over the lifecycle workload; that does not establish a fixed leak.

Every repetition returned to the same notification-room membership after three route cycles and a verified new connection. Tracked `window` listener counts were unchanged (`pagehide`, `offline`, `message`, `popstate`: one each); tracked timers went from six pending timeouts to one, zero intervals at both points. One baseline sample had an extra connection/disconnection before the lifecycle snapshot; event counters are retained, not normalized. No listener ownership or room logic was tuned. These snapshots do not measure listener churn, all event targets, or long-run retention.

## Reproduce and interpret

After the [mandatory maintenance and parity gate](54-LAWET-PHASE-6B-VALIDATION.md#reproduce), run the same driver once per build, serially, with no other browser, build or database workload active:

```bash
node frontend/parity/performance.mjs "$absoluteBuild" "$absoluteOutput" 7
```

Seven fresh Edge `158.0.4370.45` profiles per build, 1366 × 768, fourfold CPU throttling, HTTP cache disabled, `no-preference` motion, maintenance threshold disabled for sampling only. The workload pages eight sets of 50 transcript rows and appends five own-message events, inserts an unsent draft, pages five sets of 50 Contacts rows and applies five socket updates, cycles Dashboard/Contacts/ticket routes, then drops the connection and waits for a new notification-room join. Median and nearest-rank p95 are descriptive; p95 is the maximum with seven repetitions. The 35 append or row-update observations per build are clustered in seven runs, not 35 independent sessions. Updates measure time to observed state plus two animation frames, not exact paint or INP; root commits are neither component render counts nor render durations. These loopback findings do not predict latency on a production network or physical phone.

[Failed attempts](phase-6b/attempts/) are separate from the matched sample sets. Early probes hit unsettled Contacts pagination, a CDP node return and a reconnect check that could see the old room. The final sampler corrected those harness conditions before both matched runs. The mobile notice fixture initially omitted a Queue GET; the corrected fixture isolated the 16 baseline overlap assertions. No frozen references or maintenance comparison rules changed.
