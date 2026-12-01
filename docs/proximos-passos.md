# Próximos passos

## Já feito neste repositório

- Simulador de chuva, água e movimento com falhas de sensor e de rede.
- Motor de regras dos cinco níveis, com motivos e espera para descer.
- Painel com quatro cenários e encosta em 3D sincronizada.
- Avaliação em massa contra um alerta só de chuva.
- Testes automáticos das regras, dos cenários e da avaliação.

## Em seguida

1. **Leituras reais.** Trocar o simulador por um leitor de arquivos com o mesmo formato (chuva por hora, água e deslocamento por nó).
2. **Várias encostas.** Uma tela inicial com o nível de cada encosta e a pior no topo.
3. **Avisos.** Enviar mensagem para as pessoas de cada nível, com confirmação de leitura.
4. **Limites por encosta.** Calibrar os limites com o histórico de cada local, no lugar de valores fixos.
5. **Detecção de sensor com defeito.** Hoje a regra só trata o sensor que parou. Falta tratar o sensor que trava em um valor ou deriva.

## Depois do primeiro piloto

- Comparar as regras com os registros de vistoria da encosta instrumentada.
- Avaliar modelos estatísticos para prever a subida da água a partir da previsão de chuva, mantendo as regras explicáveis na decisão final.
