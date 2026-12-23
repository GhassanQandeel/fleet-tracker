import { distanceBetween, type Point } from "@fleet/shared";

interface Segment {
  from: Point;
  to: Point;
  /** Distance from the start of the route to the start of this segment. */
  startsAt: number;
  length: number;
}

/** A closed loop of streets that can be measured in meters. */
export class RoutePath {
  /** Total length in meters. */
  readonly length: number;
  private readonly segments: Segment[] = [];

  constructor(points: Point[]) {
    let startsAt = 0;
    points.forEach((from, index) => {
      const to = points[index + 1];
      if (!to) return;
      const length = distanceBetween(from, to);
      this.segments.push({ from, to, startsAt, length });
      startsAt += length;
    });
    if (startsAt === 0) {
      throw new Error("A route needs at least two different points");
    }
    this.length = startsAt;
  }

  /** The point this many meters along the route. Past the end, it starts again. */
  pointAt(meters: number): Point {
    const position = meters % this.length;
    const segment = this.segments.findLast(({ startsAt }) => startsAt <= position)!;
    const progress = (position - segment.startsAt) / segment.length;
    return {
      lat: segment.from.lat + (segment.to.lat - segment.from.lat) * progress,
      lng: segment.from.lng + (segment.to.lng - segment.from.lng) * progress,
    };
  }
}
