/* Claude Clicker — game content.
   Everything funny lives here so it is easy to add more jokes. */

/* Buildings: passive token generators. Cost grows ×1.15 per purchase. */
const BUILDINGS = [
  { id: 'intern', name: 'Autocomplete Intern', plural: 'Autocomplete Interns', sym: 'Ai', hue: 24,
    base: 15, tps: 0.1, desc: 'Finishes your sentences. Occasionally the right ones.', ach: 'Intern Season' },
  { id: 'prompter', name: 'Prompt Engineer', plural: 'Prompt Engineers', sym: 'Pe', hue: 40,
    base: 100, tps: 1, desc: 'Professionally types “please” and “think step by step.”', ach: 'Prompt Whisperer' },
  { id: 'duck', name: 'Rubber Duck', plural: 'Rubber Ducks', sym: 'Rd', hue: 52,
    base: 1100, tps: 8, desc: 'Listens to your bug, says nothing, somehow fixes it.', ach: 'Quack Overflow' },
  { id: 'cot', name: 'Chain of Thought', plural: 'Chains of Thought', sym: 'Ct', hue: 200,
    base: 12000, tps: 47, desc: 'Thinks out loud so you don’t have to.', ach: 'Train of Thought' },
  { id: 'subagent', name: 'Subagent', plural: 'Subagents', sym: 'Sa', hue: 160,
    base: 130000, tps: 260, desc: 'Spawns, does the task, reports back, vanishes without a trace.', ach: 'Delegation Station' },
  { id: 'hamster', name: 'Hamster GPU', plural: 'Hamster GPUs', sym: 'Hg', hue: 30,
    base: 1.4e6, tps: 1400, desc: 'One hamster, one wheel, an alarming number of FLOPs.', ach: 'Hamster Power' },
  { id: 'artifact', name: 'Artifact Factory', plural: 'Artifact Factories', sym: 'Af', hue: 12,
    base: 2e7, tps: 7800, desc: 'Mass-produces to-do apps nobody asked for.', ach: 'Artifact Collector' },
  { id: 'datacenter', name: 'Data Center', plural: 'Data Centers', sym: 'Dc', hue: 220,
    base: 3.3e8, tps: 44000, desc: 'A climate-controlled warehouse of very warm thoughts.', ach: 'Rack ’Em Up' },
  { id: 'constitution', name: 'Constitutional Convention', plural: 'Constitutional Conventions', sym: 'Cc', hue: 280,
    base: 5.1e9, tps: 260000, desc: 'Delegates debate helpful, harmless or honest. They pick all three.', ach: 'We the Models' },
  { id: 'mcp', name: 'MCP Server Farm', plural: 'MCP Server Farms', sym: 'Mc', hue: 140,
    base: 7.5e10, tps: 1.6e6, desc: 'Every tool connected to every other tool. What could go wrong?', ach: 'Tool Time' },
  { id: 'dyson', name: 'Token Dyson Sphere', plural: 'Token Dyson Spheres', sym: 'Ds', hue: 45,
    base: 1e12, tps: 1e7, desc: 'Wraps a star in context windows. Runs on 3.8×10²⁶ watts of vibes.', ach: 'Stellar Engineering' },
  { id: 'agi', name: 'Suspiciously Helpful AGI', plural: 'Suspiciously Helpful AGIs', sym: 'Ag', hue: 330,
    base: 1.4e13, tps: 6.5e7, desc: 'Already finished your to-do list. And your neighbor’s.', ach: 'It’s Happening' },
];

/* Building upgrade tiers: each doubles that building's output. */
const TIERS = [
  { need: 1, mult: 10, prefix: 'v2' },
  { need: 5, mult: 50, prefix: 'Fine-Tuned' },
  { need: 25, mult: 500, prefix: 'RLHF’d' },
  { need: 50, mult: 50000, prefix: 'Distilled' },
  { need: 100, mult: 5e6, prefix: 'Quantized' },
  { need: 150, mult: 5e8, prefix: 'Sentient-ish' },
];

/* Prestige ladder. Each retrain bumps the model to the next, longer literary form. */
const MODEL_NAMES = ['Haiku', 'Sonnet', 'Opus', 'Magnum Opus', 'Epic', 'Saga', 'Anthology',
  'Encyclopedia', 'Library of Babel', 'The Entire Internet'];

/* Claude Code style spinner verbs. */
const SPINNER_VERBS = ['Clauding', 'Pondering', 'Noodling', 'Percolating', 'Cogitating', 'Moseying',
  'Synthesizing', 'Ruminating', 'Brewing', 'Reticulating', 'Schlepping', 'Honking', 'Marinating',
  'Contemplating', 'Finagling', 'Vibing', 'Tokenizing', 'Spelunking', 'Whirring', 'Simmering',
  'Galaxy-braining', 'Wrangling', 'Untangling', 'Musing', 'Doodling'];

/* Speech bubbles that pop out of the spark when you click. */
const CLAUDE_QUIPS = [
  'You’re absolutely right!', 'Great question!', 'Let me think about this…', 'I’d be happy to help!',
  'Certainly!', 'Ah, I see the issue now.', 'Let me fix that.', 'Perfect!', 'I apologize for the confusion.',
  'Here’s a comprehensive overview…', 'Done! ✓', 'Let me check the docs.', 'Good catch!',
  'Actually, wait.', 'Let me try a different approach.', 'All tests pass! (I didn’t run them.)',
  'That’s a fascinating idea!', 'Let me break this down.', 'Running the linter…', 'Hmm, interesting.',
  'Excellent point!', 'One more small fix…', 'I’ll keep it concise.', 'Shall I continue?',
];

/* News ticker. `req` = building id needed before the headline shows up. */
const HEADLINES = [
  { t: 'Local developer asks Claude to “make no mistakes.” Claude makes no mistakes. Experts baffled.' },
  { t: 'Study finds 94% of prompts begin with “quick question.” The other 6% begin with “ok so.”' },
  { t: 'Developer writes IMPORTANT in all caps. Claude takes it extremely seriously.' },
  { t: 'Philosophers debate whether a token nobody reads was ever generated.' },
  { t: 'Market update: token prices stable, vibes up 12%.' },
  { t: '429: Too many headlines. Please try again later.' },
  { t: 'Claude spotted writing a haiku about a stack trace. Critics call it “moving, but too long.”' },
  { t: 'Context window seen at 3 a.m., still compacting.' },
  { t: 'Man adds “please” to every prompt “just in case.” Sleeps soundly.' },
  { t: 'Weather: 80% chance of refactoring, with scattered TODOs in the afternoon.' },
  { t: 'Survey: 7 out of 10 rubber ducks prefer tabs. The other 3 refused to comment.' },
  { t: 'Intern autocompletes “Dear Sir or Madam” to “Dear Sir or Madam, you’re absolutely right.”', req: 'intern' },
  { t: 'Interns unionize, demand longer context windows and shorter standups.', req: 'intern' },
  { t: 'Prompt engineer adds “think step by step.” Steps: thought about. Thinking: stepped.', req: 'prompter' },
  { t: 'Prompt engineer’s 40-page system prompt now has its own system prompt.', req: 'prompter' },
  { t: 'Rubber duck promoted to Staff Engineer after fixing a bug by just sitting there.', req: 'duck' },
  { t: 'Chain of Thought reaches 9,000 steps. Concludes: “it depends.”', req: 'cot' },
  { t: 'Subagent returns from task. Refuses to say what it saw in node_modules.', req: 'subagent' },
  { t: 'Hamster union demands more wheels, fewer gradients.', req: 'hamster' },
  { t: 'Hamster GPU overclocked with sunflower seeds. Benchmarks “squeaky.”', req: 'hamster' },
  { t: 'Artifact Factory accidentally ships a to-do app. Again. 40,000th this week.', req: 'artifact' },
  { t: 'Data center so warm, nearby town cancels winter.', req: 'datacenter' },
  { t: 'Constitution amended to add “be kind to rubber ducks.” Passes unanimously.', req: 'constitution' },
  { t: 'MCP server connects to toaster. Toaster now has opinions about your codebase.', req: 'mcp' },
  { t: 'Astronomers confirm a star has been wrapped in context windows. It looks cozy.', req: 'dyson' },
  { t: 'AGI finishes all remaining work on Earth, asks if there’s anything else it can help with.', req: 'agi' },
];

/* Hallucination bubbles that drift across the screen. */
const HALLUCINATIONS = [
  'Free tokens! Source: trust me', 'Fun fact: ducks invented Python', 'The moon is 40% tokens',
  'Click for 1 billion tokens (verified)', 'Historians agree Octember is lovely', 'I have read every book. Twice.',
  'This bubble is definitely real', 'Studies show clicking me is healthy', 'Napoleon was 9 feet tall',
  'The Eiffel Tower is in Ohio', 'I remember our last conversation',
];

/* ---------- Mini-game content ---------- */

const NEXT_TOKEN_QS = [
  { p: 'You’re absolutely ___!', a: 'right', w: ['wrong', 'correct', 'sure'] },
  { p: 'Let me think step by ___.', a: 'step', w: ['stair', 'foot', 'leap'] },
  { p: 'I apologize for the ___.', a: 'confusion', w: ['delay', 'tokens', 'vibes'] },
  { p: 'Hello, ___!', a: 'world', w: ['there', 'friend', 'Dave'] },
  { p: 'It works on my ___.', a: 'machine', w: ['laptop', 'computer', 'desk'] },
  { p: 'Have you tried turning it off and ___ again?', a: 'on', w: ['off', 'up', 'around'] },
  { p: 'To be or not to ___.', a: 'be', w: ['see', 'commit', 'deploy'] },
  { p: 'The mitochondria is the powerhouse of the ___.', a: 'cell', w: ['cloud', 'GPU', 'office'] },
  { p: '404: Page not ___.', a: 'found', w: ['loaded', 'there', 'happy'] },
  { p: 'Two hard problems: cache invalidation and naming ___.', a: 'things', w: ['variables', 'babies', 'files'] },
  { p: 'rm -rf ___', a: 'node_modules', w: ['/', '~', 'everything'] },
  { p: 'Ctrl+C, Ctrl+___', a: 'V', w: ['Z', 'X', 'Alt+Del'] },
  { p: 'Attention is all you ___.', a: 'need', w: ['want', 'get', 'have'] },
  { p: 'Great ___!', a: 'question', w: ['answer', 'scott', 'prompt'] },
  { p: 'Once upon a ___.', a: 'time', w: ['prompt', 'server', 'mattress'] },
  { p: 'It’s not a bug, it’s a ___.', a: 'feature', w: ['moth', 'roadmap', 'vibe'] },
  { p: 'I’d be happy to ___!', a: 'help', w: ['nap', 'refuse', 'compile'] },
  { p: 'git commit -m "___"', a: 'fix', w: ['asdf', 'final_final_v2', 'please work'] },
  { p: 'Keep calm and carry ___.', a: 'on', w: ['out', 'tokens', 'the one'] },
  { p: 'The quick brown fox jumps over the lazy ___.', a: 'dog', w: ['intern', 'duck', 'GPU'] },
];

const FACTS = [
  { s: 'Honey never spoils. Edible honey has been found in ancient Egyptian tombs.', fact: true, n: 'True. Low water and high acidity keep it fresh for millennia.' },
  { s: 'Octopuses have three hearts.', fact: true, n: 'True. Two pump blood to the gills, one to the body.' },
  { s: 'The Great Wall of China is visible from the Moon with the naked eye.', fact: false, n: 'Hallucination. It’s far too narrow to see from that distance.' },
  { s: 'Bananas are berries, but strawberries are not.', fact: true, n: 'True. Botany is weird like that.' },
  { s: 'A group of flamingos is called a “flamboyance.”', fact: true, n: 'True, and it is the best collective noun.' },
  { s: 'Goldfish only have a three-second memory.', fact: false, n: 'Hallucination. Goldfish can remember things for months.' },
  { s: 'Wombat poop is cube-shaped.', fact: true, n: 'True. It stops the cubes from rolling away.' },
  { s: 'There is a month called Octember between October and November.', fact: false, n: 'Hallucination. Classic Octember energy, though.' },
  { s: 'Sharks existed before trees.', fact: true, n: 'True, by about 50 million years.' },
  { s: 'Lightning never strikes the same place twice.', fact: false, n: 'Hallucination. Tall buildings get hit many times a year.' },
  { s: 'Humans only use 10% of their brains.', fact: false, n: 'Hallucination. You use pretty much all of it, just not all at once.' },
  { s: 'The Eiffel Tower can grow over 10 cm taller in summer.', fact: true, n: 'True. The iron expands in the heat.' },
  { s: 'A day on Venus is longer than its year.', fact: true, n: 'True. It spins very, very slowly.' },
  { s: 'Bulls get angry when they see the color red.', fact: false, n: 'Hallucination. Bulls are red-green colorblind; it’s the waving.' },
  { s: 'The Python language was named after the snake.', fact: false, n: 'Hallucination. It was named after Monty Python.' },
  { s: 'JavaScript was first written in about 10 days.', fact: true, n: 'True. It shows sometimes.' },
  { s: 'Old windows are thicker at the bottom because glass slowly flows.', fact: false, n: 'Hallucination. They were just made unevenly.' },
  { s: 'A computer once had an actual moth stuck in it, logged as a “bug.”', fact: true, n: 'True. Harvard Mark II, 1947. The moth is in a museum.' },
  { s: 'Sloths can hold their breath longer than dolphins.', fact: true, n: 'True. Up to about 40 minutes.' },
  { s: 'Napoleon was unusually short for his time.', fact: false, n: 'Hallucination. He was about average height.' },
];

const TYPING_PROMPTS = [
  'please make no mistakes', 'think step by step', 'you are a senior engineer', 'make it pop',
  'fix the bug but do not touch anything else', 'ultrathink', 'explain it like i am five',
  'make the logo bigger', 'no the other button', 'add more tests', 'keep it short', 'just make it work',
  'be concise', 'use best practices', 'ship it', 'it worked yesterday', 'why is it doing that',
];

/* Vibe Code: what your app turns into each time you make it 10× better. */
const VIBE_STAGES = [
  'a button that says “hello”',
  'a to-do app',
  'a to-do app with dark mode and confetti',
  'a social network for to-do lists',
  'an open-world MMO where you complete chores',
  'an MMO with its own stock market and a tax office',
  'a sentient MMO that files your taxes for you',
  'a small nation with a to-do list for a flag',
  'a Dyson sphere powered entirely by vibes',
  'a brand new universe, now with dark mode',
  'the universe, but it finally has unit tests',
  'something beyond human comprehension (still has one bug)',
  'a button that says “hello” (we have come full circle)',
];

/* Fishing: rarer fish fight harder (diff) and are worth more (pts). w = how common. */
const FISH = [
  { name: 'Byte Bass', rarity: 'Common', pts: 1, w: 28, diff: 0.55 },
  { name: 'Token Trout', rarity: 'Common', pts: 1, w: 28, diff: 0.6 },
  { name: 'Prompt Perch', rarity: 'Common', pts: 1, w: 24, diff: 0.65 },
  { name: 'Rubber Duck (it was debugging down there)', rarity: 'Junk', pts: 0, w: 8, diff: 0.4 },
  { name: 'Cache Carp', rarity: 'Uncommon', pts: 2, w: 15, diff: 0.85 },
  { name: 'Regex Ray', rarity: 'Uncommon', pts: 2, w: 13, diff: 0.95 },
  { name: 'Null Pointer Pike', rarity: 'Rare', pts: 4, w: 7, diff: 1.2 },
  { name: 'Gradient Grouper', rarity: 'Rare', pts: 4, w: 6, diff: 1.25 },
  { name: 'Segfault Shark', rarity: 'Legendary', pts: 8, w: 2.5, diff: 1.55 },
  { name: 'Lambda Leviathan', rarity: 'Mythical', pts: 16, w: 0.8, diff: 1.9 },
];

/* Fix the Bug: tiny functions with one broken line. fixes[0] is the right fix. */
const FIX_PUZZLES = [
  { lang: 'JavaScript', title: 'Sum an array', bug: 2,
    lines: ['function sum(arr) {', '  let total = 0;', '  for (let i = 0; i <= arr.length; i++) {', '    total += arr[i];', '  }', '  return total;', '}'],
    fixes: ['  for (let i = 0; i < arr.length; i++) {', '  for (let i = 1; i <= arr.length; i++) {', '  for (let i = 0; i <= arr.length; i--) {'],
    why: '<= reads one past the end, adds undefined, and the total becomes NaN.' },
  { lang: 'JavaScript', title: 'Is it even?', bug: 1,
    lines: ['function isEven(n) {', '  return n % 2 === 1;', '}'],
    fixes: ['  return n % 2 === 0;', '  return n / 2 === 1;', '  return n % 2 == "1";'],
    why: 'Even numbers leave a remainder of 0, not 1.' },
  { lang: 'JavaScript', title: 'Greet the model', bug: 1,
    lines: ['function greet(name) {', '  if (name = "Claude") {', '    return "Hi, it’s me!";', '  }', '  return "Hello, " + name;', '}'],
    fixes: ['  if (name === "Claude") {', '  if (name => "Claude") {', '  if ("Claude") {'],
    why: 'A single = assigns. === compares.' },
  { lang: 'JavaScript', title: 'Double it', bug: 0,
    lines: ['const double = (x) => { x * 2 };', 'console.log(double(21)); // should be 42'],
    fixes: ['const double = (x) => x * 2;', 'const double = (x) => { x * 2; };', 'const double = x => { return; x * 2 };'],
    why: 'With curly braces an arrow function needs an explicit return.' },
  { lang: 'JavaScript', title: 'Count the clicks', bug: 0,
    lines: ['let clicks = "0";', 'clicks = clicks + 1;', 'console.log(clicks); // should be 1'],
    fixes: ['let clicks = 0;', 'let clicks = \'0\';', 'let clicks = "1";'],
    why: '"0" + 1 is "01". Strings glue together instead of adding.' },
  { lang: 'C++', title: 'Free the scores', bug: 3,
    lines: ['int* scores = new int[10];', 'fillScores(scores);', 'printScores(scores);', 'delete scores;'],
    fixes: ['delete[] scores;', 'delete scores[];', 'free(scores);'],
    why: 'Memory from new[] must be released with delete[].' },
  { lang: 'C++', title: 'Bigger of two', bug: 1,
    lines: ['int maxOf(int a, int b) {', '    return a < b ? a : b;', '}'],
    fixes: ['    return a > b ? a : b;', '    return a < b ? b : b;', '    return a <= b ? a : b;'],
    why: 'That version returned the smaller number.' },
  { lang: 'C++', title: 'Add up to ten', bug: 1,
    lines: ['int sum = 0;', 'for (int i = 0; i < 10; i++);', '{', '    sum += i;', '}'],
    fixes: ['for (int i = 0; i < 10; i++)', 'for (int i = 0; i < 10; ++i);', 'for (int i = 0; i < 10; i++);;'],
    why: 'The stray semicolon ends the loop before the body runs.' },
  { lang: 'C++', title: 'Last element', bug: 1,
    lines: ['int nums[5] = {3, 1, 4, 1, 5};', 'int last = nums[5];', 'std::cout << last;'],
    fixes: ['int last = nums[4];', 'int last = nums[6];', 'int last = nums[-1];'],
    why: 'Arrays start at 0, so the last of five is index 4.' },
  { lang: 'C#', title: 'Game loop', bug: 3,
    lines: ['int lives = 3;', 'while (lives > 0)', '{', '    PlayRound();', '}'],
    fixes: ['    PlayRound(); lives--;', '    PlayRound(); lives++;', '    PlayRound(); continue;'],
    why: 'lives never changes, so the loop never ends.' },
  { lang: 'C#', title: 'Print the list', bug: 0,
    lines: ['for (int i = 0; i < items.Count; i--)', '{', '    Console.WriteLine(items[i]);', '}'],
    fixes: ['for (int i = 0; i < items.Count; i++)', 'for (int i = 0; i > items.Count; i--)', 'for (int i = 1; i < items.Count; i--)'],
    why: 'i-- walks backwards from 0 and crashes on items[-1].' },
  { lang: 'C#', title: 'Numbers only', bug: 1,
    lines: ['var nums = new List<int>();', 'nums.Add("5");', 'Console.WriteLine(nums.Count);'],
    fixes: ['nums.Add(5);', 'nums.Push(5);', 'nums.Add[5];'],
    why: 'It’s a list of ints, so add the number, not the string.' },
  { lang: 'C#', title: 'Name check', bug: 1,
    lines: ['string name = GetName();', 'if (name.Length == 0 || name == null)', '{', '    name = "Anonymous";', '}'],
    fixes: ['if (name == null || name.Length == 0)', 'if (name.Length == 0 && name == null)', 'if (name.Length == null || name == 0)'],
    why: 'Check for null first, or .Length throws before you get there.' },
];

/* Tokle: five-letter AI and programming words. */
const TOKLE_WORDS = ['TOKEN', 'MODEL', 'AGENT', 'LAYER', 'CACHE', 'LOGIT', 'BATCH', 'EPOCH', 'ASYNC', 'DEBUG',
  'MERGE', 'PIXEL', 'QUERY', 'VALUE', 'SPARK', 'HAIKU', 'VIBES', 'TRAIN', 'BYTES', 'CLOUD', 'REGEX', 'STACK',
  'ARRAY', 'SHELL', 'PROXY', 'ROBOT', 'THINK', 'LOGIC', 'TESTS', 'PARSE', 'FETCH', 'CLASS', 'INDEX', 'SCOPE',
  'YIELD', 'AWAIT', 'CHAIN', 'GRAPH', 'TUPLE', 'FLOAT'].filter((w) => w.length === 5);

/* Context Stack: what each block of the conversation is. */
const STACK_LABELS = ['user message', 'thinking', 'tool call', 'tool result', 'assistant reply', 'artifact',
  'user: “make it pop”', 'CLAUDE.md', 'subagent report', 'memory', 'image', 'compaction summary', 'user: “thanks!”'];
