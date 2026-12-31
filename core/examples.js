// @ts-check
/** Whole apps in Telos, which the prompt teaches the language with. Each starts with the request it answers. */
export const EXAMPLES = {
  'todo-list': `// A to-do list where I can add tasks, tick them off and clear finished ones
draft = ""
todos = [
  { title: "Book the dentist", done: no }
  { title: "Renew the parking permit", done: yes }
]

[
  ### "To-do list"
  ? draft "New task" "What needs doing?"   !!! "Add" {
    draft or stop "Type a task first."
    todos += { title: trim(draft), done: no }
    draft = ""
  }
  * todos "{count(todos, not done)} left"
    ? done title
  todos.done -> ! "Clear finished" { todos -= done }
]
`,

  'tip-calculator': `// A tip calculator that splits the bill between friends
bill = 86.40
tip = 18%
people = 3
extra = bill * tip
total = bill + extra
each = total / max(1, people)

[
  ### "Split the bill"
  ? bill   ? tip in [15%, 18%, 20%, 25%]   ? people
  ---
  ### "{if(people > 1, "Each person pays", "You pay")} {currency(each)}"
  # "{currency(bill)} bill + {currency(extra)} tip = {currency(total)}"
]
`,

  'weather': `// Check the weather for any city
city = "Fort Lauderdale"
found = nothing
place = nothing
forecast = nothing
days = forecast.daily

! find {
  found <~ "https://geocoding-api.open-meteo.com/v1/search?name={city}&count=1"
  found.results or stop "I couldn't find that place."
  place = first(found.results)
  forecast <~ "https://api.open-meteo.com/v1/forecast?latitude={place.latitude}&longitude={place.longitude}&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto"
}
! find

[
  ### "Weather"
  ? city   !!! "Check" find
  forecast ->
    ### "{place.name}, {place.country}: {round(forecast.current.temperature_2m)}°C now"
    ## days.temperature_2m_max, days.temperature_2m_min by days.time
]
`,

  'shop-sales': `// See how my shop did this half-year, and what sold
sales = [{ month: "Jan", online: 4200, shop: 6100 }, { month: "Feb", online: 4600, shop: 5400 }, { month: "Mar", online: 5900, shop: 6300 }, { month: "Apr", online: 6400, shop: 6000 }, { month: "May", online: 7100, shop: 6600 }, { month: "Jun", online: 7900, shop: 6200 }]
kinds = [{ name: "Coffee", amount: 38200 }, { name: "Cakes", amount: 21900 }, { name: "Gifts", amount: 12600 }]
target = 11000
view = "Chart"

### "Shop sales"
[
  ?tabs view in ["Chart", "Table"]   ? target in 8000..16000 by 500 "Monthly target"
  view == "Chart" ->
    xychart "Sales by month"
      x-axis sales.month
      y-axis "USD"
      bar "Online" sales.online
      bar "In the shop" sales.shop
      line "Half the target" map(sales, target / 2)
  else
    table sales
]
[
  pie "What sold"
    kinds.name : kinds.amount
]   [
  # "Best month"
  #### first(sort(map(sales, { month, total: online + shop }), total, desc)).month
]
`,

  'study-buddy': `// Quiz me on any topic, and let me check my answers
topic = "The water cycle"
level = "beginner"
quiz = []

[
  ### "Study buddy"
  ? topic   ? level in ["beginner", "intermediate", "expert"]
  !!! "Make a quiz" {
    quiz <~ "Write 4 multiple-choice questions about {topic} for a {level} learner. Each has 3 or 4 short choices, one correct answer copied exactly from the choices, and a one-sentence explanation." as [{ q, choices: [text], answer, why }]
  }
]
** quiz
  ### q
  * choices
    ! item { outer.picked = item }
  item.picked ->
    item.picked == answer -> ##+ "Right. {why}"
    else ##- "It's {answer}. {why}"
else "Pick a topic and press Make a quiz."
`,

  'trip-agent': `// Trip agent: a plan you approve, with reasons, and a way back.
city = "Lisbon"
budget = 900
plan = [
  { title: "Compare flights", cost: 180, status: "done", why: "The Tuesday flight is cheapest and lands before noon." }
  { title: "Hold a hotel in Alfama", cost: 420, status: "now", why: "It is a short walk from everything on your list." }
  { title: "Book the tile museum", cost: 24, status: "waiting", why: "You said you like quiet mornings." }
]
talk = [{ who: "me", text: "Three days, not too rushed." }, { who: "Planner", text: "I kept **one thing per day** and left the evenings free." }]
note = ""
ideas = ["Make it cheaper", "Add a day trip"]
answer = nothing
total = sum(plan.cost)

[
  ### "Three days in Lisbon"
  (
    # "Planned so far"
    #### currency(total)
  )   (
    ? budget in 300..2000 by 50 "Budget"
    total > budget -> #- "Over by {currency(total - budget)}"
  )
  *steps plan
    ## title   # currency(cost)
    ^ why
    status == "now" -> !? "Approve" "This spends {currency(cost)} of your budget." { item.status = "done", say "Approved" }
    status != "done" -> ! "Skip" { plan -= item }
  else # "Nothing planned."
  undoable -> ! "Undo" undo
]
[
  ### "Talk it over"
  *talk talk
    #prose text
  * ideas
    ! item { note = item }
  ? note "Message"   !!! "Send" {
    note or stop "Write a message first."
    talk += { who: "me", text: note }
    answer <~ "You are a trip planner for {city}, budget {budget}, plan so far: {join(plan.title, ", ")}. Reply in at most two sentences to: {note}" as { reply: text }
    talk += { who: "Planner", text: answer.reply }
    note = ""
  }
]
`,

  'checkout-flow': `// How do shoppers move through my shop, and where do they turn back or leave?
moves = [
  { from: "Search", to: "Product", phone: 420, laptop: 510 }
  { from: "Home", to: "Product", phone: 260, laptop: 240 }
  { from: "Advert", to: "Product", phone: 310, laptop: 60 }
  { from: "Product", to: "Basket", phone: 390, laptop: 460 }
  { from: "Product", to: "Left", phone: 600, laptop: 350 }
  { from: "Basket", to: "Checkout", phone: 210, laptop: 340 }
  { from: "Basket", to: "Product", phone: 70, laptop: 55 }
  { from: "Basket", to: "Left", phone: 110, laptop: 65 }
  { from: "Checkout", to: "Bought", phone: 120, laptop: 285 }
  { from: "Checkout", to: "Basket", phone: 45, laptop: 20 }
  { from: "Checkout", to: "Left", phone: 45, laptop: 35 }
]
device = "Everyone"
least = 0
seen = map(moves, { from: from, to: to, visits: if(device == "Phone", phone, if(device == "Laptop", laptop, phone + laptop)) })
bought = sum(filter(seen, to == "Bought").visits)
came = sum(filter(seen, contains(["Search", "Home", "Advert"], from)).visits)

### "Where shoppers go"
?tabs device in ["Everyone", "Phone", "Laptop"] "Device"   ? least in 0..300 by 10 "Hide paths under"
&&&flow seen by visits where visits >= least "How shoppers move through the shop"
[
  # "Visits to a product"
  ### came
]   [
  # "Bought"
  ### bought
]   [
  # "Of visits end in a sale"
  ### percent(bought / came)
]
# "Sample numbers."
`,

  'coffee-bar': `// A website for a neighbourhood coffee bar

name = ""
guests = 2
day = "2027-02-13"
booked = no
menu = [
  { dish: "Cortado", note: "Double shot, steamed oat or whole milk", price: 4.2, look: "a cortado in a small glass on a stone counter" }
  { dish: "Cardamom bun", note: "Baked here every morning at six", price: 4.8, look: "a glossy braided cardamom bun on a plate" }
  { dish: "Cold brew", note: "Steeped eighteen hours, served over ice", price: 5, look: "cold brew coffee over ice in a tall glass" }
]

@logo "Halfmoon Coffee"   ! "Menu" "#menu"   ! "Our story" "#story"   !! "Book a table" "#book"

===== dark @ "a small coffee bar at dawn, warm lamps, barista behind the counter, seen from the street"
#### "Coffee worth getting up for"
"Small-batch roasts and warm buns, on the corner since 2014."
~
!!! "Book a table" "#book"   !! "See the menu" "#menu"

==== "Menu"
### "What people come back for"
*** menu
  [
    @@ look
    ### "{dish}, {currency(price)}"
    # note
  ]

==== soft "Story"
@@@ "hands pouring latte art, close up, morning light"   (
  ### "Roasted twelve steps from your cup"
  "We buy from six farms, roast on Tuesdays and Fridays, and stop when it is gone."
  # "Beans are sold by the bag at the counter."
)

==== tint "Book"
(
  ### "Save a seat"
  "Tables are held for fifteen minutes."
)   [
  booked -> ##+ "See you on {date(day)}, {name}. Table for {guests}."
  else ? name "Your name"
  not booked -> ? guests   ? day
  not booked -> !!! "Book it" {
    name or stop "Tell us your name first."
    booked = yes
  }
]

=== foot
@logo "Halfmoon Coffee"   # "14 Mill Lane. Open every day, 7 to 4."
`,
};
