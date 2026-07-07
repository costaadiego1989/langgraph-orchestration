import 'dotenv/config';
import { StateGraph, Annotation, END } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { ChatPromptTemplate } from '@langchain/core/prompts';

// Estado compartilhado entre todos os nós
const GraphState = Annotation.Root({
  topic: Annotation<string>(),
  pesquisa: Annotation<string>(),
  artigo: Annotation<string>(),
  feedback: Annotation<string>(),
  nota: Annotation<number>(),
  aprovado: Annotation<boolean>(),
  tentativas: Annotation<number>(),
});

const model = new ChatOpenAI({
  modelName: 'tencent/hy3:free',
  temperature: 0.7,
});

// Nó: Pesquisador
async function pesquisar(state: typeof GraphState.State) {
  console.log('\n🔍 [Pesquisador] Trabalhando...');
  
  const prompt = ChatPromptTemplate.fromMessages([
    ['system', 'Você é um pesquisador técnico. Liste 5 pontos-chave com dados concretos. Direto ao ponto.'],
    ['user', 'Pesquise sobre: {topic}'],
  ]);

  const chain = prompt.pipe(model).pipe(new StringOutputParser());
  const pesquisa = await chain.invoke({ topic: state.topic });
  
  console.log('✅ [Pesquisador] Concluído');
  return { pesquisa, tentativas: 0 };
}

// Nó: Escritor
async function escrever(state: typeof GraphState.State) {
  console.log('\n✍️ [Escritor] Trabalhando...');
  
  let userInput = `Tema: ${state.topic}\n\nPesquisa:\n${state.pesquisa}`;
  if (state.feedback) {
    userInput += `\n\n⚠️ FEEDBACK (corrija):\n${state.feedback}`;
  }

  const prompt = ChatPromptTemplate.fromMessages([
    ['system', 'Escritor técnico. Crie artigo com título, intro, 3 seções, conclusão. ~300 palavras. Se há feedback, corrija.'],
    ['user', '{input}'],
  ]);

  const chain = prompt.pipe(model).pipe(new StringOutputParser());
  const artigo = await chain.invoke({ input: userInput });
  
  console.log('✅ [Escritor] Concluído');
  return { artigo, tentativas: (state.tentativas || 0) + 1 };
}

// Nó: Revisor
async function revisar(state: typeof GraphState.State) {
  console.log('\n📝 [Revisor] Avaliando...');

  const prompt = ChatPromptTemplate.fromMessages([
    ['system', `Revisor rigoroso. Avalie o artigo.
Responda APENAS JSON:
{{"nota": <1-10>, "aprovado": <true/false>, "feedback": "<problemas ou 'Nenhum'>"}}`],
    ['user', '{artigo}'],
  ]);

  const chain = prompt.pipe(model).pipe(new StringOutputParser());
  const output = await chain.invoke({ artigo: state.artigo });

  try {
    const jsonMatch = output.match(/\{[\s\S]*\}/);
    const review = JSON.parse(jsonMatch![0]);
    console.log(`📊 Nota: ${review.nota}/10 | Aprovado: ${review.aprovado}`);
    return { nota: review.nota, aprovado: review.aprovado, feedback: review.feedback };
  } catch {
    console.log('⚠️ Parser falhou, aprovando');
    return { nota: 7, aprovado: true, feedback: 'Nenhum' };
  }
}

// Decide: loop pro escritor OU finaliza
function decidirProximo(state: typeof GraphState.State): string {
  if (state.aprovado) return END;
  if (state.tentativas >= 3) {
    console.log('⚠️ Limite de tentativas. Finalizando.');
    return END;
  }
  console.log('🔄 Reprovado. Voltando pro escritor...');
  return 'escrever';
}

// Montar grafo
const graph = new StateGraph(GraphState)
  // Registra nó no grafo
  .addNode('pesquisar', pesquisar)
  .addNode('escrever', escrever)
  .addNode('revisar', revisar)
  // Conecta dois pontos num grafo
  .addEdge('__start__', 'pesquisar')     // Início: pesquisar
  .addEdge('pesquisar', 'escrever')       // pesquisar: escrever
  .addEdge('escrever', 'revisar')         // escrever: revisar
  //depois de revisar, CHAMA uma função que DECIDE pra onde ir
  .addConditionalEdges('revisar', decidirProximo);  // revisar: decide loop ou end

// Compilar
const app = graph.compile();

// Executar
console.log('🚀 LANGGRAPH: Multi-agente com loop de revisão');

const result = await app.invoke({
  topic: 'WebAssembly e o futuro do backend',
});

console.log('\n' + '═'.repeat(60));
console.log('📄 RESULTADO FINAL:');
console.log(`Nota: ${result.nota}/10`);
console.log(`Tentativas: ${result.tentativas}`);
console.log(`Aprovado: ${result.aprovado}`);
console.log('═'.repeat(60));
console.log(result.artigo);

