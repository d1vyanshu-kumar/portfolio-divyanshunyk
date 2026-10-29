interface Window {
  sound?: {
    play: (name: string, options?: { x?: number }) => void;
  };
}
