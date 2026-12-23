import * as THREE from "three";

export interface RouteWaypoint {
  x: number;
  z: number;
  /** Velocidade alvo (m/s) ao passar por este ponto. */
  speed?: number;
  /** Tempo de parada (s) neste ponto. */
  stop?: number;
}

export interface Route {
  id: string;
  curve: THREE.CatmullRomCurve3;
  waypoints: RouteWaypoint[];
  length: number;
}

/**
 * Rotas de veículos baseadas em curvas Catmull-Rom com waypoints,
 * pontos de parada e controle de velocidade.
 */
export class RouteManager {
  private routes = new Map<string, Route>();

  addRoute(id: string, waypoints: RouteWaypoint[], closed = true): Route {
    const points = waypoints.map((w) => new THREE.Vector3(w.x, 0, w.z));
    const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.5);
    const route: Route = {
      id,
      curve,
      waypoints,
      length: curve.getLength(),
    };
    this.routes.set(id, route);
    return route;
  }

  getRoute(id: string): Route | undefined {
    return this.routes.get(id);
  }

  /** Amostra posição e tangente em uma distância normalizada [0,1). */
  sample(route: Route, u: number): { position: THREE.Vector3; tangent: THREE.Vector3 } {
    const t = ((u % 1) + 1) % 1;
    const position = route.curve.getPointAt(t);
    const tangent = route.curve.getTangentAt(t);
    return { position, tangent };
  }

  /** Cria uma linha visual para depuração da rota. */
  createDebugLine(route: Route, color = 0x4fd8ff): THREE.Line {
    const points = route.curve.getPoints(200);
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 });
    return new THREE.Line(geometry, material);
  }

  dispose(): void {
    this.routes.clear();
  }
}
