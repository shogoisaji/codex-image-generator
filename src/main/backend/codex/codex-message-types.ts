export type JsonRpcResponse = {
  id?: number;
  result?: {
    thread?: {
      id: string;
    };
  };
  error?: {
    message: string;
  };
};

export type CodexStreamMessage = JsonRpcResponse & {
  method?: string;
  params?: {
    item?: {
      type?: string;
      result?: string;
      revisedPrompt?: string;
    };
    turn?: {
      status?: string;
      error?: {
        message?: string;
      };
    };
    error?: {
      message: string;
    };
  };
};

export type CodexInputItem =
  | { type: 'text'; text: string }
  | { type: 'localImage'; path: string };
