# Year calendar for veterinary clinic posts

Dated hooks for planning. Observances are marked with who sponsors them; the
rest are seasonal habits. Check each year's exact date before posting. The
month's parasite and seasonal reminders by region are in
`seasonal-risks.json`; recall and weather posts come from the Pet Risk Radar
and cannot be dated in advance.

Contents
- Every week
- By month
- Movable and yearly dates
- Days to be careful with

## Every week

- **Two open radar slots:** a recall or a heat or cold alert, filled the day
  it happens (`vet-pet-risk-radar`).
- **One prevention post:** parasites, dental, vaccines, weight, toxic foods.
- **One people or patient post:** a patient with a `consent.md` entry, a
  staff pet, a rescue partner.
- **Friday:** weekend hours and where to go after hours (`emergency_line`).

## By month

| Month | Hooks |
|---|---|
| January | New year prevention schedule; cold snaps and antifreeze (north); "new pet from the holidays" first visit |
| February | National Pet Dental Health Month (AVMA, all month); Valentine's chocolate and flowers (lilies are dangerous for cats) |
| March | Spring ticks wake up; Easter lilies and spring bulbs; spring cleaning products stored away |
| April | Tick checks after walks; Easter chocolate; heartworm testing before mosquito season |
| May | First heat days: no pets in parked cars; lawn and garden chemicals |
| June | Summer heat: walks early or late, the back-of-hand pavement check; Atlantic hurricane season runs June 1 to November 30 (NOAA National Hurricane Center) |
| July | July 4 fireworks: pets inside, ID tags and microchip registration checked (AVMA: fireworks can startle pets and make them run away); barbecue scraps and skewers |
| August | Peak mosquitoes and heartworm reminders; back to school routines for pets left alone |
| September | National Preparedness Month (FEMA, September): a go-bag for your pet; fall ticks |
| October | Halloween candy (chocolate, xylitol) and costumes; fall ticks |
| November | Thanksgiving plates (bones, fatty scraps, onions and garlic); first cold alerts (north) |
| December | Holiday foods (chocolate, xylitol, grapes and raisins), tinsel and cats, holiday hours |

## Movable and yearly dates

- Heat and cold alerts: whenever NWS issues them for your zone (the radar).
- FDA pet food recalls: whenever FDA posts them (the radar).
- Daylight saving changes and federal holidays: hours posts
  (the year's federal holidays: `https://date.nager.at/api/v3/PublicHolidays/<year>/US`, parser `lib/feeds/holidays.py`).
- Your clinic: anniversary, new veterinarian, new equipment, vaccine or
  microchip clinics, adoption events with rescue partners.

## Days to be careful with

- A recall that is old or terminated (check the FDA page) is not news.
- Euthanasia, loss and pet memorial posts: only with the owner's explicit
  consent, no images of the procedure, and never as marketing.
- Viral "national pet days" with no link to the clinic: skip, or tie them to
  something useful (a staff pet, a prevention tip).
