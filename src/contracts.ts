// Draft integration boundaries. Providers own their sign-in and session lifecycle.
export interface InterviewProvider {
  readonly id: string;
  authenticate(signal: AbortSignal): Promise<void>;
  evaluate(input: Readonly<{statement: string; submission: string; phase: 'approach' | 'code'}>,
    signal: AbortSignal): Promise<unknown>;
  dispose(): void;
}

export interface LanguageRunner {
  readonly languageId: string;
  probe(sdkPath: string, signal: AbortSignal): Promise<string>;
  run(request: Readonly<{sdkPath: string; sourcePath: string; stdin: string}>,
    signal: AbortSignal): Promise<{stdout: string; stderr: string; exitCode: number}>;
}
