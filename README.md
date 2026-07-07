# LangGraph Agent Orchestration

Orquestração de agentes com LangGraph: state machines, routing condicional, e loops de feedback — o padrão de mercado para sistemas multi-agente em produção.

## O que faz

- StateGraph com estado tipado compartilhado entre nós
- Pipeline: Pesquisar → Escrever → Revisar
- Routing condicional: Revisor decide se volta pro Escritor ou finaliza
- Guardrail: max tentativas como condição de parada

## Stack

- TypeScript
- @langchain/langgraph (StateGraph, Annotation, conditional edges)
- @langchain/openai (ChatOpenAI)
- OpenRouter como backend

## Como rodar

```bash
npm install
cp .env.example .env  # OPENAI_API_KEY=sua-key-openrouter + OPENAI_BASE_URL=https://openrouter.ai/api/v1
npm run ex1
```

## Grafo

```
START → [pesquisar] → [escrever] → [revisar] → decidirProximo()
              ↑                                       │
              │            retorna "escrever"          │
              └───────────────────────────────────────┘
                                                      │
                              retorna END ─────────────┘
```

## Conceitos LangGraph

| Conceito | O que faz |
|----------|----------|
| `Annotation.Root({...})` | Define schema do estado compartilhado |
| `addNode('nome', fn)` | Registra nó (função que transforma estado) |
| `addEdge('a', 'b')` | Transição fixa: depois de A, sempre B |
| `addConditionalEdges('a', fn)` | Transição dinâmica: fn decide próximo nó |
| `.compile()` | Transforma grafo em app executável |
| `app.invoke({...})` | Roda o grafo com estado inicial |

## Demonstração

```
🚀 LANGGRAPH: Multi-agente com loop de revisão

🔍 [Pesquisador] Trabalhando... ✅
✍️ [Escritor] Trabalhando... ✅
📝 [Revisor] Avaliando...
📊 Nota: 8/10 | Aprovado: true

═══════════════════════
📄 RESULTADO FINAL:
Nota: 8/10 | Tentativas: 1 | Aprovado: true
```

## vs TypeScript puro

| Aspecto | TS puro | LangGraph |
|---------|---------|----------|
| Fluxo | `if/for` manual | Grafo declarativo |
| Estado | Variáveis locais | Annotation (tipado, compartilhado) |
| Condicional | `if (aprovado)` | `addConditionalEdges` |
| Debug | console.log | Checkpoints + state history |

## Aprendizados-chave

- `addEdge` = seta fixa ("depois de A, execute B")
- `addConditionalEdges` = seta com decisão (função retorna nome do próximo nó)
- Nó retorna objeto parcial — LangGraph faz merge no estado
- `{{` escapa chaves em prompts LangChain (evita interpretar como variável)
- LangGraph vale pra fluxos complexos; pipeline simples não precisa
