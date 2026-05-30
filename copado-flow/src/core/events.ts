// ─────────────────────────────────────────────
// copado-flow — Core Event Bus
// ─────────────────────────────────────────────
// Central event system for decoupled communication
// between all modules. Does not replace any existing
// execution flow — only adds observable hooks.

import EventEmitter from "eventemitter3";
import { EventType, FlowEvent } from "../types";

type EventHandler = (event: FlowEvent) => void;

class EventBus {
  private emitter: EventEmitter;
  private history: FlowEvent[] = [];
  private maxHistory = 500;

  constructor() {
    this.emitter = new EventEmitter();
  }

  /**
   * Emit an event to all registered listeners.
   */
  emit(type: EventType, payload: Record<string, any> = {}, source?: string): void {
    const event: FlowEvent = {
      type,
      payload,
      timestamp: Date.now(),
      source,
    };

    this.history.push(event);
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }

    this.emitter.emit(type, event);
    this.emitter.emit("*", event); // wildcard listeners
  }

  /**
   * Subscribe to a specific event type.
   */
  on(type: EventType | "*", handler: EventHandler): () => void {
    this.emitter.on(type, handler);
    return () => this.emitter.off(type, handler);
  }

  /**
   * Subscribe to an event type, but only fire once.
   */
  once(type: EventType, handler: EventHandler): void {
    this.emitter.once(type, handler);
  }

  /**
   * Remove a specific handler for an event type.
   */
  off(type: EventType | "*", handler: EventHandler): void {
    this.emitter.off(type, handler);
  }

  /**
   * Wait for a specific event to fire. Returns a promise.
   */
  waitFor(type: EventType, timeoutMs = 30000): Promise<FlowEvent> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.emitter.off(type, handler);
        reject(new Error(`Timeout waiting for event: ${type}`));
      }, timeoutMs);

      const handler = (event: FlowEvent) => {
        clearTimeout(timer);
        resolve(event);
      };

      this.emitter.once(type, handler);
    });
  }

  /**
   * Get event history, optionally filtered by type.
   */
  getHistory(type?: EventType): FlowEvent[] {
    if (type) {
      return this.history.filter((e) => e.type === type);
    }
    return [...this.history];
  }

  /**
   * Clear all event history.
   */
  clearHistory(): void {
    this.history = [];
  }

  /**
   * Remove all listeners.
   */
  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }
}

// Singleton event bus instance
export const eventBus = new EventBus();
export { EventBus };
