"use client";

import { useEffect } from "react";

/**
 * Lleva el foco al elemento del ancla de la URL (p. ej. #session-21 tras "Ver más"), para que el
 * lector de pantalla y el teclado sigan desde la primera sesión nueva y no desde arriba. Next.js
 * hace scroll hasta el ancla, pero no mueve el foco. Se monta de nuevo con cada página (`key`).
 */
export function FocusOnHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.focus({ preventScroll: true });
  }, []);
  return null;
}
