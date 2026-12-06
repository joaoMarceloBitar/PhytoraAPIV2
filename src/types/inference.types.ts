export interface PredicaoTopK {
  class: string;
  index: number;
  confidence: number;
}

export interface ResultadoInferencia {
  predictedClass: string;
  predictedIndex: number;
  confidence: number;
  topPredictions: PredicaoTopK[];
}

export interface RequisicaoWorker {
  id: string;
  imagePath: string;
}

export type MensagemWorker =
  | {
      status: 'ready';
      message: string;
      device: string;
      classes: string[];
      config: Record<string, unknown>;
    }
  | { status: 'startup_error'; message: string; traceback: string }
  | { id: string; ok: true; result: ResultadoInferencia }
  | { id: string; ok: false; error: string; traceback: string };
