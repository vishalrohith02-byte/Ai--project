"""Generate the synthetic sample dataset (no real people, no real data).

Run:  python data/generate_sample.py
Output: data/employee_attrition.csv  (210 rows)

Includes two deliberate edge cases for testing:
  * Legal  - 8 employees, 0 attrition   (zero-attrition department)
  * Admin  - 1 employee                  (single-employee department)
"""
import math
import random
from pathlib import Path

import pandas as pd

random.seed(42)

# department -> (headcount, base attrition "pressure")
DEPARTMENTS = {
    "Sales": (45, 0.9),
    "Engineering": (50, 0.0),
    "Support": (40, 0.7),
    "Operations": (30, 0.2),
    "Finance": (18, -0.5),
    "HR": (18, -0.6),
}
OVERTIME_SHARE = {"Sales": 0.55, "Support": 0.6, "Engineering": 0.4,
                  "Operations": 0.35, "Finance": 0.2, "HR": 0.15}


def make_row(i, dept, pressure, force_left=None):
    years = round(max(0.3, random.gauss(4.5, 3.0)), 1)
    base = {"Sales": 38000, "Engineering": 70000, "Support": 30000,
            "Operations": 42000, "Finance": 55000, "HR": 45000,
            "Legal": 60000, "Admin": 28000}[dept]
    income = int(base * random.uniform(0.8, 1.3) + years * 1500)
    overtime = "Yes" if random.random() < OVERTIME_SHARE.get(dept, 0.2) else "No"
    sat = random.choices([1, 2, 3, 4], weights=[15, 25, 35, 25])[0]

    z = -2.1 + pressure
    z += 1.1 if overtime == "Yes" else 0
    z += {1: 1.0, 2: 0.4, 3: -0.2, 4: -0.7}[sat]
    z += -0.15 * min(years, 8)
    p = 1 / (1 + math.exp(-z))
    left = (random.random() < p) if force_left is None else force_left
    return {
        "emp_id": f"E{i:04d}", "department": dept, "years_at_company": years,
        "monthly_income": income, "overtime": overtime,
        "job_satisfaction": sat, "attrition": "Yes" if left else "No",
    }


rows, i = [], 1
for dept, (n, pressure) in DEPARTMENTS.items():
    for _ in range(n):
        rows.append(make_row(i, dept, pressure)); i += 1
for _ in range(8):                       # zero-attrition department
    rows.append(make_row(i, "Legal", -1, force_left=False)); i += 1
rows.append(make_row(i, "Admin", 0, force_left=True))   # single employee

df = pd.DataFrame(rows).sample(frac=1, random_state=1).reset_index(drop=True)
out = Path(__file__).parent / "employee_attrition.csv"
df.to_csv(out, index=False)
print(f"Wrote {len(df)} rows to {out}")
print(df.groupby("department")["attrition"].apply(lambda s: (s == "Yes").mean().round(3)))
