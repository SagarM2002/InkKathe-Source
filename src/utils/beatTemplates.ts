// Original prompts. These are optional planning aids, not required page timings.
import type { Kind } from "../model";
export type BeatTemplate = { id: string; name: string; kinds: Kind[]; beats: [string, string][] };
const film: Kind[] = ["Short film", "Feature film"];
const series: Kind[] = ["Series", "Web series", "Instagram series"];
export const beatTemplates: BeatTemplate[] = [
  {id:"compact",name:"Short film · 10 beats",kinds:["Short film"],beats:[
    ["Opening image","Find the image, mood or immediate situation that introduces the story."],
    ["Setup","Establish the central character, desire and everyday circumstances."],
    ["Disturbance","Introduce a change that cannot simply be ignored."],
    ["Dramatic question","Make the problem and stakes intelligible."],
    ["Complications","Let the character's attempts create consequences."],
    ["Turning point","Change what the character knows, wants or can do."],
    ["Crisis","Place the character before a difficult choice."],
    ["Climax","Dramatize the decision or final confrontation."],
    ["Consequence","Show what the choice costs or changes."],
    ["Closing image","End on a meaningful visual or emotional impression."]
  ]},
  {id:"three",name:"Three acts · feature",kinds:film,beats:[
    ["Opening","Introduce the world and tone."],["Character and desire","Set up the protagonist and stakes."],["Catalyst","Disrupt the normal situation."],["First decision","Cross into the central conflict."],["Attempts","Explore obstacles and relationships."],["Midpoint change","Reveal a new truth or shift the stakes."],["Complications","Let consequences accumulate."],["Crisis","Force a choice with a real cost."],["Final plan","Find a new approach."],["Climax","Resolve the central question through action."],["Aftermath","Show the new situation."]
  ]},
  {id:"fifteen",name:"15 landmarks · feature",kinds:["Feature film"],beats:[
    ["Opening image","Show the starting condition."],["Central theme","Raise a question that the story will explore."],["World and character","Lay out the relationships, habits and tensions."],["Disruption","Introduce the catalyst."],["Hesitation","Explore whether and why the character will act."],["Commitment","Make the first major decision."],["Secondary relationship","Introduce a complementary emotional strand."],["Exploration","Develop the story's distinctive premise."],["Midpoint shift","Change direction or stakes."],["Pressure mounts","Bring obstacles and consequences together."],["Lowest point","Test what the protagonist fears losing."],["Reflection","Let the experience reshape the protagonist's thinking."],["New strategy","Find a different course of action."],["Final confrontation","Dramatize the decisive effort."],["Closing image","Show the contrast with the beginning."]
  ]},
  {id:"five",name:"Five acts",kinds:film,beats:[
    ["Act I · introduction","Set up the world and tensions."],["Act II · complication","Make the initial decisions lead to new obstacles."],["Act III · reversal","Change the balance of the central conflict."],["Act IV · crisis","Push consequences toward a decisive choice."],["Act V · resolution","Show the climactic action and its aftermath."]
  ]},
  {id:"eight",name:"Eight sequences",kinds:["Feature film"],beats:[
    ["Sequence 1","Introduce the central character and world."],["Sequence 2","Disrupt the routine and establish a goal."],["Sequence 3","First attempts and obstacles."],["Sequence 4","Build to a midway reversal."],["Sequence 5","Explore consequences of the reversal."],["Sequence 6","Bring pressure to a crisis."],["Sequence 7","Prepare and execute the decisive choice."],["Sequence 8","Resolve and show consequences."]
  ]},
  {id:"interval",name:"Indian feature · optional interval",kinds:["Feature film"],beats:[
    ["Opening image","Establish the tone and world."],["Setup","Establish relationships and desire."],["Disruption","Introduce the main problem."],["First-half development","Build attempts, stakes and conflict."],["Pre-interval pressure","Bring narrative threads together."],["Interval turn (optional)","A revelation, reversal or decision that redefines the stakes."],["Second-half consequences","Explore the new situation."],["Major reversal","Challenge the protagonist's understanding."],["Crisis","Make the final choice costly."],["Climax","Dramatize the resolution."],["Final image","Show what is left afterward."]
  ]},
  {id:"hero",name:"Mythic character journey",kinds:film,beats:[
    ["Familiar world","Show the starting circumstances."],["Invitation to change","Introduce the challenge."],["Resistance","Explore fear or reluctance."],["Help and preparation","Introduce guidance, tools or allies."],["Crossing over","Enter the unfamiliar situation."],["Tests and relationships","Let alliances and conflict evolve."],["Approach","Move toward the hardest challenge."],["Ordeal","Test the protagonist's deepest need."],["Discovery","Reveal what the experience has taught."],["Journey back","Explore the consequences of returning."],["Final test","Show whether the protagonist has changed."],["Return","Reveal what the character brings back."]
  ]},
  {id:"circle",name:"Eight-stage character arc",kinds:film,beats:[
    ["Comfort","Show the familiar situation."],["Need","Reveal a desire or lack."],["Departure","Enter unfamiliar circumstances."],["Adaptation","Learn how the new situation works."],["Attainment","Reach the desired object or answer."],["Cost","Reveal its price."],["Return","Move toward the familiar world."],["Change","Show the resulting transformation."]
  ]},
  {id:"season",name:"Series · season arc",kinds:series,beats:[
    ["Premise","Define the recurring story engine."],["Pilot hook","Establish the audience's first question."],["Relationships","Establish recurring character dynamics."],["Early complications","Build episode objectives and their consequences."],["Midseason turn","Reveal a change in the central direction."],["Escalation","Bring recurring threads together."],["Season crisis","Test the main characters' choices."],["Finale","Deliver the season's payoff."],["Next question (optional)","Leave a meaningful ongoing tension if needed."]
  ]},
  {id:"episode",name:"Web series · episode beats",kinds:series,beats:[
    ["Opening hook","Introduce the episode's question."],["Objective","Establish what the character wants now."],["Conflict","Create an obstacle."],["Development","Let responses complicate the story."],["Turn","Introduce a revelation or new choice."],["Payoff","Resolve the immediate question or change its meaning."],["Continuity","Connect the result to the larger arc."]
  ]},
  {id:"vertical",name:"Instagram · short episode",kinds:["Instagram series"],beats:[
    ["Hook","Give a reason to keep watching from the first image or line."],["Immediate situation","Make the context and objective clear."],["Complication","Introduce friction without long exposition."],["Shift","Change the meaning of the moment."],["Payoff","Deliver an emotional, comic or dramatic result."],["End hook (optional)","Create anticipation or a satisfying ending."]
  ]},
  {id:"free",name:"Custom / experimental",kinds:[...film,...series],beats:[
    ["Opening","What does the audience first experience?"],["Development","What changes as the film progresses?"],["Ending","What emotional or visual impression remains?"]
  ]},
];
export function availableBeatTemplates(kind: Kind) {
  return beatTemplates.filter(t => t.kinds.includes(kind));
}
