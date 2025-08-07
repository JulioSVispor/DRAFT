function shuffleArray(array) {
  // Função para embaralhar um array (Fisher-Yates)
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function draft() {
  const melhoresJogadores = [
    "Kylian Mbappé", "Rodri", "Erling Haaland", "Kevin De Bruyne", "Jude Bellingham",
    "Harry Kane", "Vinícius Júnior", "Martin Ødegaard", "Mohamed Salah", "Virgil van Dijk",
    "Lautaro Martínez", "Robert Lewandowski", "Lionel Messi", "Antoine Griezmann", "Phil Foden",
    "Fede Valverde", "Antonio Rüdiger", "Bernardo Silva", "Jamal Musiala", "Florian Wirtz"
  ];

  // Criar jogadores adicionais para completar o draft até 360 jogadores
  const jogadoresAdicionais = [];
  for (let i = 21; i <= 360; i++) {
    jogadoresAdicionais.push(`Jogador_${i}`);
  }

  // Lista completa de jogadores disponíveis para o draft (exceto os 20 melhores)
  let currentPick = 0;
let draftStarted = false;
const MAX_PICKS = 20; // Total de escolhas no draft

  // Nomes dos times
  const times = [];
  for (let i = 1; i <= 20; i++) {
    times.push(`Time_${i}`);
  }

  // Elencos dos times
  const elencos = {};
  times.forEach(time => elencos[time] = []);

  // 1. Distribuir os 20 melhores jogadores entre os 20 times
  shuffleArray(melhoresJogadores);
  times.forEach((time, idx) => {
    elencos[time].push(melhoresJogadores[idx]);
  });

  // Remover os jogadores já escolhidos dos disponíveis
  melhoresJogadores.forEach(jogador => {
    const index = jogadoresDisponiveis.indexOf(jogador);
    if (index !== -1) {
      jogadoresDisponiveis.splice(index, 1);
    }
  });

  // 2. Rodadas seguintes: 17 rodadas para completar 18 jogadores por time
  const totalRodadas = 17;

  for (let rodada = 1; rodada <= totalRodadas; rodada++) {
    console.log(`\n--- RODADA ${rodada} ---`);

    // Embaralhar a ordem de escolha
    shuffleArray(times);

    times.forEach((time, ordem) => {
      // Escolher jogador aleatório da lista disponível
      const escolhidoIdx = Math.floor(Math.random() * jogadoresDisponiveis.length);
      const jogadorEscolhido = jogadoresDisponiveis.splice(escolhidoIdx, 1)[0];
      elencos[time].push(jogadorEscolhido);

      console.log(`${ordem + 1}º a escolher: ${time} escolheu ${jogadorEscolhido}`);
    });
  }

  // Mostrar elencos finais
  console.log("\n=== ELENCOS FINAIS ===");
  Object.entries(elencos).forEach(([time, elenco]) => {
    console.log(`\n${time} (${elenco.length} jogadores):`);
    elenco.forEach(jogador => console.log(`  - ${jogador}`));
  });

  return elencos;
}

// Executar o draft
draft();
