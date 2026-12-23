import * as THREE from "three";
import type { Route, RouteManager } from "./RouteManager.ts";
import type { Truck } from "../entities/vehicles/Vehicles.ts";

export interface VehicleAgent {
  id: string;
  object: THREE.Object3D;
  route: Route;
  /** Distância normalizada percorrida [0,1). */
  u: number;
  speed: number;
  /** Tempo restante de parada. */
  wait: number;
  wheels?: THREE.Object3D[];
  wheelRadius: number;
  truck?: Truck;
  paused: boolean;
  /** Altura do piso onde o veículo circula (m). */
  groundY?: number;
}

/**
 * Controla veículos ao longo de rotas: avanço por delta time, orientação
 * pela tangente, rotação de rodas e paradas em waypoints.
 */
export class VehicleController {
  private agents: VehicleAgent[] = [];
  private enabled = true;

  constructor(private routeManager: RouteManager) {}

  addAgent(agent: VehicleAgent): void {
    this.agents.push(agent);
  }

  getAgents(): readonly VehicleAgent[] {
    return this.agents;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  pauseAgent(id: string, paused: boolean): void {
    const a = this.agents.find((x) => x.id === id);
    if (a) a.paused = paused;
  }

  update(delta: number): void {
    if (!this.enabled) return;
    for (const agent of this.agents) {
      if (agent.paused) continue;
      if (agent.wait > 0) {
        agent.wait -= delta;
        continue;
      }

      const route = agent.route;
      const du = (agent.speed * delta) / route.length;
      agent.u = (agent.u + du) % 1;

      const { position, tangent } = this.routeManager.sample(route, agent.u);
      agent.object.position.set(position.x, agent.groundY ?? 0, position.z);
      // o modelo do caminhão aponta para +X; alinha +X à tangente da rota
      const yaw = Math.atan2(-tangent.z, tangent.x);
      agent.object.rotation.y = yaw;

      // rotação das rodas (eixo lateral Z)
      const distance = agent.speed * delta;
      if (agent.truck) {
        agent.truck.rotateWheels(distance);
      } else if (agent.wheels) {
        const angle = distance / agent.wheelRadius;
        for (const w of agent.wheels) w.rotation.z += angle;
      }

      // parada em waypoint próximo
      const wpCount = route.waypoints.length;
      const wpIndex = Math.floor(agent.u * wpCount) % wpCount;
      const wp = route.waypoints[wpIndex];
      if (wp?.stop && wp.stop > 0) {
        const localU = (agent.u * wpCount) % 1;
        if (localU < 0.02) agent.wait = wp.stop;
      }
    }
  }
}
