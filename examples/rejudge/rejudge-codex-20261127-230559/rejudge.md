Second judge: `gpt-6.1-sol`. Each cell is the builder whose attempt it picked.

| Run | Recorded judge's pick | Second judge, as recorded | Second judge, A and B swapped |
|---|---|---|---|
| `bench-csv-parse-20261127-212850` | opus | sol | sol |
| `bench-glob-match-20261127-213121` | opus | opus | sol |
| `bench-json-pointer-20261127-212248` | opus | sol | sol |
| `bench-semver-range-20261127-213637` | opus | sol | sol |
| `bench-slugify-translit-20261127-214428` | opus | opus | opus |
| `bench-token-bucket-20261127-214744` | opus | sol | sol |

As recorded, the second judge picked the same builder as the recorded judge in 2 of 6.
With A and B swapped, the second judge picked the same builder as the recorded judge in 1 of 6.
With A and B swapped, it picked the same builder in 5 of 6 (a different pick means it followed the position, not the attempt).
