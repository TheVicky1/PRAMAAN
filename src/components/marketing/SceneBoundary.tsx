"use client";

// Catches anything the 3D scene throws: a chunk that fails to load, a WebGL
// context that cannot be created, or the physics wasm failing. It renders
// nothing in that case, so the flat badge underneath stays on screen and the
// rest of the page keeps working.

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  onError?: () => void;
}

interface State {
  failed: boolean;
}

export default class SceneBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
