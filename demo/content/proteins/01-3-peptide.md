---
id: p-peptide
section: 1
title: Пептидная связь
short: Пептидная связь
lead: При построении белковой молекулы аминокислоты соединяются друг с другом пептидными связями и образуют длинные полипептидные цепи.
---

:::def Пептидная связь
Ковалентная связь, возникающая при взаимодействии α-карбоксильной группы ($\ce{-COOH}$) одной аминокислоты и α-аминогруппы ($\ce{-NH2}$) другой аминокислоты.
:::

## Образование дипептида

$$
\begin{array}{ccccccccccc}
\ce{H2N} & \hb & \ce{CH} & \hb & \col{b}{\ce{COOH}} & \;+\; & \col{r}{\ce{H2N}} & \hb & \ce{CH} & \hb & \ce{COOH} \\
 && \vb &&&&&& \vb && \\
 && \ce{R1} &&&&&& \ce{R2} &&
\end{array}
\ \ce{->[][- H2O]}\
\begin{array}{ccccccccccc}
\ce{H2N} & \hb & \ce{CH} & \hb & \tip{Пептидная связь −CO−NH−}{bond}{\col{b}{\ce{CO}}} & \tip{Пептидная связь −CO−NH−}{bond}{\hb} & \tip{Пептидная связь −CO−NH−}{bond}{\col{r}{\ce{NH}}} & \hb & \ce{CH} & \hb & \ce{COOH} \\
 && \vb &&&&&& \vb && \\
 && \ce{R1} &&&&&& \ce{R2} &&
\end{array}
$$

Это **реакция конденсации**: она сопровождается отщеплением молекулы воды. Образуется дипептид, а группа атомов [$\ce{-CO-NH-}$](#hl=bond) и есть пептидная связь.

## Строение пептида

:::split
$$
\begin{array}{ccccccccccccccccccc}
 && \grp{r}{\ce{R1}} &&&& \grp{bond res}{\ce{H}} && \grp{r res}{\ce{R2}} &&&&&& \ce{H} && \grp{r}{\ce{R}_n} && \\
 && \grp{r}{\vb} &&&& \grp{bond res}{\vb} && \grp{r res}{\vb} &&&&&& \vb && \grp{r}{\vb} && \\
\grp{nterm}{\ce{H2N}} & \hb & \grp{backbone}{\ce{CH}} & \grp{backbone}{\hb} & \grp{backbone bond}{\ce{C}} & \grp{backbone bond}{\hb} & \grp{backbone bond res}{\ce{N}} & \grp{backbone res}{\hb} & \grp{backbone res}{\ce{CH}} & \grp{backbone res}{\hb} & \grp{backbone res}{\ce{C}} & \grp{backbone}{\hb} & \cdots & \grp{backbone}{\hb} & \grp{backbone}{\ce{N}} & \grp{backbone}{\hb} & \grp{backbone}{\ce{CH}} & \hb & \grp{cterm}{\ce{COOH}} \\
 &&&& \grp{bond}{\db} &&&&&& \grp{res}{\db} &&&&&&&& \\
 &&&& \grp{bond}{\ce{O}} &&&&&& \grp{res}{\ce{O}} &&&&&&&&
\end{array}
$$

+++

Нажмите на термин — он подсветится в формуле.

- [Аминокислотные остатки](#hl=res) — звенья цепи, остатки аминокислот после образования пептидных связей.
- [Пептидная группа](#hl=bond) — $\ce{-CO-NH-}$, в ней находится пептидная связь.
- [Пептидный остов](#hl=backbone) — цепь повторяющихся групп $\ce{-NH-CH-CO-}$.
- [Радикалы](#hl=r) — боковые цепи, отходящие от остова.
- [N-конец](#hl=nterm) — аминокислотный остаток, имеющий свободную α-аминогруппу.
- [C-конец](#hl=cterm) — аминокислотный остаток, имеющий свободную α-карбоксильную группу.
:::

## Пример: дипептид с пролином

$$
\begin{array}{ccccccccccc}
 && \grp{ala}{\ce{CH3}} &&&&&&&& \\
 && \grp{ala}{\vb} &&&&&&&& \\
\grp{ala}{\ce{H2N}} & \grp{ala}{\hb} & \grp{ala}{\ce{CH}} & \grp{ala}{\hb} & \grp{ala}{\ce{CO}} & \tip{Пептидная связь: у атома азота пролина нет водорода}{bond}{\hb} & \grp{pro}{\ce{N}} & \grp{pro}{\hb} & \grp{pro}{\ce{CH}} & \grp{pro}{\hb} & \grp{pro}{\ce{COOH}} \\
 &&&&&& \grp{pro}{\vb} && \grp{pro}{\vb} && \\
 &&&&&& \grp{pro}{\ce{H2C}} && \grp{pro}{\ce{CH2}} && \\
 &&&&&& \grp{pro}{\dd} && \grp{pro}{\du} && \\
 &&&&&&& \grp{pro}{\ce{CH2}} &&& \\[4pt]
 && \text{Ала} &&&&& \text{Про} &&&
\end{array}
$$

Аланилпролин (Ала-Про): [остаток аланина](#hl=ala) и [остаток пролина](#hl=pro). В [пептидной связи](#hl=bond) с пролином у атома азота нет водорода — это важно для вторичной структуры.

:::key Прочность пептидной связи
Пептидная связь очень прочная. Для её гидролиза вне организма нужны жёсткие условия: 24 часа в концентрированной соляной кислоте ($\ce{HCl}$) при температуре около $110\,^\circ\mathrm{C}$. В живой клетке пептидную связь расщепляют специфические протеолитические ферменты — **протеазы** (пептидогидролазы).
:::
