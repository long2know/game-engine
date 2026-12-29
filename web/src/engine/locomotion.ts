import type { Vector3 } from 'three';

/**
 * Solve two rigid links in one coordinate frame. Assume finite vectors and positive
 * lengths in metres; pole is a preferred bend direction, not a point.
 * Outputs must be distinct from each other and the inputs, except end may be target.
 * Returns false if the end had to be clamped to the nearest reachable position.
 */
export function solveTwoLink(root: Vector3, target: Vector3, pole: Vector3, upper: number, lower: number,
  joint: Vector3, end: Vector3): boolean {
  const { x, y, z } = target; // Keep the exact goal while using end as the direction.
  const axis = end.subVectors(target, root);
  const distance = axis.length();
  if (distance === 0) {
    // With no target axis, fold back along the pole.
    if (pole.lengthSq() === 0) joint.set(1, 0, 0);
    else joint.copy(pole).normalize();
    end.copy(root).addScaledVector(joint, upper - lower);
    joint.multiplyScalar(upper).add(root);
    return upper === lower;
  }

  axis.divideScalar(distance);
  const near = Math.abs(upper - lower), far = upper + lower;
  const reach = Math.max(near, Math.min(far, distance));
  if (reach === near || reach === far) {
    joint.copy(root).addScaledVector(axis, reach === near && upper < lower ? -upper : upper);
  } else {
    const along = .5 * (reach + (upper - lower) * far / reach);
    const height = Math.sqrt(Math.max(0, upper * upper - along * along));
    // Project the pole perpendicular to the axis using two crosses. Substitute
    // a stable plane normal if the pole doesn't define a bend plane.
    joint.crossVectors(axis, pole);
    if (joint.lengthSq() <= Number.EPSILON * pole.lengthSq()) {
      if (Math.abs(axis.x) < Math.abs(axis.y)) joint.set(1, 0, 0);
      else joint.set(0, 1, 0);
    }
    joint.cross(axis).setLength(height).addScaledVector(axis, along).add(root);
  }
  if (reach === distance) end.set(x, y, z);
  else end.multiplyScalar(reach).add(root);
  return reach === distance;
}
