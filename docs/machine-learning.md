# Machine learning design · phase 7

```mermaid
flowchart LR
  Facts[Scoped facts] --> Quality{Complete history?}
  Quality -->|No| Explain[Unavailable with reason]
  Quality -->|Yes| Features[Lagged features at cutoff]
  Features --> Split[Rolling chronological folds]
  Split --> Models[Baselines and candidates]
  Models --> Scores[MAE RMSE WAPE]
  Scores --> Select[Compare to baseline]
  Select --> Registry[Version and train through cutoff]
  Registry --> Forecast[Scoped forecast and limitations]
  Forecast --> Monitor[Compare actuals and monitor drift]
```

Train by business, branch set, category and currency. Complete observed days with zero only on verified open days. Offer 7, 30 and 90-day horizons. Initial guardrail requires two complete weekly cycles for features and at least two full validation horizons after warmup. Extend for seasonality. Suppress results with unresolved gaps. Use rolling origins, fit imputation and scaling inside training only. Lagged sales, weekday, month, known holidays and pre-announced promotions are allowed. Do not use future realized prices, stock or sales.

Compare trailing moving average, weekly seasonal naive, linear regression, bounded RandomForestRegressor and Statsmodels time series when enough cycles exist. Score absolute error mean, square root of mean squared errors and WAPE = sum absolute errors / sum absolute actuals where nonzero. Report held-out scores per horizon. Prefer the simpler baseline on ties. Show actual and predicted series, interval only if validated, model version, training date, cutoff and limitations. Pandas and NumPy prepare data. Load Joblib artifacts only from trusted internal registry after integrity and version validation.

## Stock

Convert receipts, orders and sales to base units. Daily rate = units sold / observed days. Exclude unobserved and censored stockout days and label the limitation. Days remaining = available stock / rate. Reorder point = rate × supplier lead days + safety stock. Position = on hand + on order − backorders. Recommend max(0, target stock − position), rounded to pack size. With no sales show undefined days and consider slow moving. With missing factors withhold quantities. Flag negative inventory for reconciliation.

Status precedence is out of stock at zero or below, critical when coverage falls below lead time, low stock at reorder point, slow moving under configured velocity, overstock above configured target and healthy otherwise. Show unknown for incomplete evidence.

## Other analyses

- Basket analysis uses distinct completed baskets. Support = joint count / basket count, confidence = joint count / antecedent count, lift = confidence / consequent frequency. Suppress rare pairs and undefined ratios. Rank bundles, cross-sells and higher-value alternatives with evidence.
- RFM uses days since last purchase, distinct orders and net revenue per customer in one currency. Version thresholds for VIP, loyal, new, potential, at risk and inactive. Exclude guests. Consider scaled K-Means only with sufficient stable cohorts.
- Compare same-weekday sales, refund ratios, discount rates, inventory deltas and transaction amounts against historical robust ranges. Use Isolation Forest only after validating false positive rates. Every alert records severity, reason, evidence, date and a review action. Never infer fraud.
