// Load Bengaluru lakes
var lakes = ee.FeatureCollection('projects/gee-lake-project/assets/bengaluru_lakes');

// Center map on lakes
Map.centerObject(lakes, 11);

// Show lakes on map
Map.addLayer(lakes, {color: 'blue'}, 'Bengaluru Lakes');

// Filter Bellandur Lake using correct field
var bellandur = lakes.filter(
  ee.Filter.eq('name', 'Bellandur Lake')
);

// Display Bellandur in red
Map.addLayer(bellandur, {color: 'red'}, 'Bellandur Lake');

// Zoom safely
Map.centerObject(bellandur, 12);

// Load Sentinel-2 Surface Reflectance data
var s2 = ee.ImageCollection('COPERNICUS/S2_SR')
  .filterBounds(bellandur)
  .filterDate('2024-01-01', '2024-01-31')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));

print('Sentinel-2 images:', s2);

// Create a median composite from Sentinel-2 images
var s2_median = s2.median();

// Display true color (RGB) image
Map.addLayer(
  s2_median,
  {
    bands: ['B4', 'B3', 'B2'], // Red, Green, Blue
    min: 0,
    max: 3000
  },
  'Sentinel-2 RGB'
);

// Function to add NDWI band
function addNDWI(image) {
  var ndwi = image.normalizedDifference(['B3', 'B8']).rename('NDWI');
  return image.addBands(ndwi);
}

// Apply NDWI to Sentinel-2 collection
var s2_ndwi = s2.map(addNDWI);

// Take median NDWI image
var ndwiImage = s2_ndwi.select('NDWI').median();

// Display NDWI
Map.addLayer(
  ndwiImage,
  {min: -1, max: 1, palette: ['brown', 'white', 'blue']},
  'NDWI'
);

// Clip NDWI to Bellandur Lake
var ndwiClipped = ndwiImage.clip(bellandur);

// Create water mask with lower threshold
var waterMask = ndwiClipped.gt(0.0);

// Display water mask
Map.addLayer(
  waterMask.updateMask(waterMask),
  {palette: ['blue']},
  'Water Mask (Clipped)'
);

// Calculate water area inside Bellandur Lake
var waterArea = waterMask
  .multiply(ee.Image.pixelArea())
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: bellandur.geometry(),
    scale: 10,
    maxPixels: 1e9
  });

// Convert to square kilometers
var waterSqKm = ee.Number(waterArea.values().get(0)).divide(1e6);

print('Bellandur Lake water area (sq.km):', waterSqKm);

// Function to calculate water area for a given month
function getMonthlyWaterArea(startDate, endDate) {

  // Load Sentinel-2 for the given month
  var s2_month = ee.ImageCollection('COPERNICUS/S2_SR')
    .filterBounds(bellandur)
    .filterDate(startDate, endDate)
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));

  // Calculate NDWI
  var ndwi_month = s2_month.map(function(image) {
    return image.addBands(
      image.normalizedDifference(['B3', 'B8']).rename('NDWI')
    );
  }).select('NDWI').median();

  // Clip to Bellandur Lake
  var ndwi_clipped = ndwi_month.clip(bellandur);

  // Water mask (threshold)
  var waterMask = ndwi_clipped.gt(0.0);

  // Calculate water area
  var waterArea = waterMask
    .multiply(ee.Image.pixelArea())
    .reduceRegion({
      reducer: ee.Reducer.sum(),
      geometry: bellandur.geometry(),
      scale: 10,
      maxPixels: 1e9
    });

  // Convert to sq.km
  var waterSqKm = ee.Number(waterArea.values().get(0)).divide(1e6);

  return waterSqKm;
}

// SAFE monthly water area function for ANY lake
function getMonthlyWaterAreaForLake(lakeFeature, startDate, endDate) {

  var geometry = lakeFeature.geometry();

  var s2_month = ee.ImageCollection('COPERNICUS/S2_SR')
    .filterBounds(geometry)
    .filterDate(startDate, endDate)
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 40));

  var count = s2_month.size();

  var waterArea = ee.Algorithms.If(
    count.gt(0),

    ee.Image(
      s2_month
        .map(function(img) {
          return img.normalizedDifference(['B3', 'B8']).rename('NDWI');
        })
        .median()
        .clip(geometry)
    )
      .gt(0)
      .multiply(ee.Image.pixelArea())
      .reduceRegion({
        reducer: ee.Reducer.sum(),
        geometry: geometry,
        scale: 10,
        maxPixels: 1e9
      })
      .get('NDWI'),

    0
  );

  return ee.Number(waterArea).divide(1e6);
}

// Define months list (server-side)
var months = ee.List([
  ['2024-01-01', '2024-02-01'],
  ['2024-02-01', '2024-03-01'],
  ['2024-03-01', '2024-04-01'],
  ['2024-04-01', '2024-05-01'],
  ['2024-05-01', '2024-06-01'],
  ['2024-06-01', '2024-07-01'],
  ['2024-07-01', '2024-08-01'],
  ['2024-08-01', '2024-09-01'],
  ['2024-09-01', '2024-10-01'],
  ['2024-10-01', '2024-11-01'],
  ['2024-11-01', '2024-12-01'],
  ['2024-12-01', '2025-01-01']
]);

// Generate monthly water area for ALL lakes
var allLakeMonthly = lakes.map(function(lake) {

  var lakeName = lake.get('name');

  var monthlyFeatures = months.map(function(m) {
    m = ee.List(m);

    var start = ee.String(m.get(0));
    var end = ee.String(m.get(1));

    var area = getMonthlyWaterAreaForLake(lake, start, end);

    return ee.Feature(null, {
      Lake: lakeName,
      Start_Date: start,
      End_Date: end,
      Water_Area_sqkm: area
    });
  });

  return ee.FeatureCollection(monthlyFeatures);
}).flatten();

print('Monthly Water Area – All Lakes', allLakeMonthly);

// Export all lakes monthly water area to Google Drive
Export.table.toDrive({
  collection: allLakeMonthly,
  description: 'Bengaluru_All_Lakes_Monthly_Water_Area_2024',
  fileFormat: 'CSV'
});


// Create 500m buffer around each lake
var lakes_500m = lakes.map(function(feature) {
  return feature.buffer(500);
});

// Display 500m buffer
Map.addLayer(lakes_500m, {color: 'yellow'}, '500m Buffer');


// Create 1000m buffer around each lake
var lakes_1000m = lakes.map(function(feature) {
  return feature.buffer(1000);
});

// Display 1000m buffer
Map.addLayer(lakes_1000m, {color: 'orange'}, '1000m Buffer');


// Bands for ML
var mlBands = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'];

// Sentinel-2 composite for ML (FIXED)
var s2_ml = ee.ImageCollection('COPERNICUS/S2_SR')
  .filterBounds(lakes_1000m)
  .filterDate('2024-01-01', '2024-12-31')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .select(mlBands)     // ✅ SELECT FIRST
  .median();           // ✅ THEN MEDIAN


Map.addLayer(
  s2_ml,
  {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000},
  'ML Composite (Fixed)'
);


// ===== TRAINING DATA PLACEHOLDERS =====


var geometry = 
    /* color: #d63000 */
    /* locked: true */
    ee.Geometry.MultiPoint(
        [[77.67212085942283, 12.937094514889418],
         [77.65774421910301, 12.933121013187428],
         [77.7415226318519, 12.951551110151945],
         [77.61787424413254, 12.90982460438119],
         [77.62043198727666, 12.981957944520174]]),
    geometry2 = 
    /* color: #98ff00 */
    /* locked: true */
    ee.Geometry.MultiPoint(
        [[77.60985036596452, 12.983040771391789],
         [77.6109447072426, 12.98253895149632],
         [77.59379330205262, 12.989927912292568],
         [77.59285587000191, 12.989709679085191],
         [77.72361595940515, 13.027945051115987]]),
    geometry3 = 
    /* color: #0b4a8b */
    /* locked: true */
    ee.Geometry.MultiPoint(
        [[77.60375152998161, 12.954232119674769],
         [77.59142555685516, 12.973049891452446],
         [77.59191371889587, 12.972825109049827],
         [77.5912887641954, 12.972720559025893],
         [77.59162135811324, 12.97260294019646]]);
         
         
var waterPoints = ee.FeatureCollection(
  geometry.coordinates().map(function(coord) {
    return ee.Feature(
      ee.Geometry.Point(coord),
      {'class': 0}
    );
  })
);

var builtupPoints = ee.FeatureCollection(
  geometry2.coordinates().map(function(coord) {
    return ee.Feature(
      ee.Geometry.Point(coord),
      {'class': 1}
    );
  })
);

var vegetationPoints = ee.FeatureCollection(
  geometry3.coordinates().map(function(coord) {
    return ee.Feature(
      ee.Geometry.Point(coord),
      {'class': 2}
    );
  })
);

print('Water points:', waterPoints.size());
print('Built-up points:', builtupPoints.size());
print('Vegetation points:', vegetationPoints.size());

Map.addLayer(waterPoints, {color: 'blue'}, 'Water points');
Map.addLayer(builtupPoints, {color: 'red'}, 'Built-up points');
Map.addLayer(vegetationPoints, {color: 'green'}, 'Vegetation points');


// Merge all training samples
var trainingPoints = waterPoints
  .merge(builtupPoints)
  .merge(vegetationPoints);
// .merge(barrenPoints); // add later if you created barren

print('Total training samples:', trainingPoints.size());


// Sample pixel values from ML composite
var trainingData = s2_ml.sampleRegions({
  collection: trainingPoints,
  properties: ['class'],
  scale: 10
});

print('Training data:', trainingData.limit(5));


// Train Random Forest classifier
var rfClassifier = ee.Classifier.smileRandomForest({
  numberOfTrees: 100
}).train({
  features: trainingData,
  classProperty: 'class',
  inputProperties: s2_ml.bandNames()
});


// Classify Sentinel-2 composite
var classified = s2_ml.classify(rfClassifier);


// Visualization palette
var lulcPalette = [
  '0000FF', // Water (0)
  'FF0000', // Built-up (1)
  '00FF00'  // Vegetation (2)
  // 'A0522D' // Barren (3)
];

// Display classified map
Map.addLayer(
  classified.clip(lakes_1000m),
  {min: 0, max: 2, palette: lulcPalette},
  'LULC Classification'
);


// Extract built-up class (class = 1)
var builtupMask = classified.eq(1);

/*
Map.addLayer(
  builtupMask.updateMask(builtupMask),
  {palette: ['red']},
  'Built-up Mask'
); */

// Function to calculate built-up percentage inside 500m buffer
function getBuiltupPercentage(lakeFeature) {

  var buffer500 = lakeFeature.geometry().buffer(500);

  // Built-up area (sq.m)
  var builtupArea = builtupMask
    .multiply(ee.Image.pixelArea())
    .reduceRegion({
      reducer: ee.Reducer.sum(),
      geometry: buffer500,
      scale: 10,
      maxPixels: 1e9
    })
    .get('classification');

  // Total buffer area (sq.m)
  var totalArea = ee.Image.pixelArea()
    .reduceRegion({
      reducer: ee.Reducer.sum(),
      geometry: buffer500,
      scale: 10,
      maxPixels: 1e9
    })
    .values()
    .get(0);

  // Built-up percentage
  var builtupPercent = ee.Number(builtupArea)
    .divide(ee.Number(totalArea))
    .multiply(100);

  return builtupPercent;
}

// Calculate encroachment percentage for all lakes
var encroachmentStats = lakes.map(function(lake) {

  var lakeName = lake.get('name');
  var builtupPct = getBuiltupPercentage(lake);

  return ee.Feature(null, {
    Lake: lakeName,
    Builtup_Percentage_500m: builtupPct
  });
});


print('Encroachment percentage (500m buffer)', encroachmentStats);

// print(encroachmentStats.first());


// Function to compute water stress score for a lake
function getWaterStress(lakeFeature) {

  var geom = lakeFeature.geometry();

  // Sentinel-2 water mask (reuse NDWI logic)
  var s2 = ee.ImageCollection('COPERNICUS/S2_SR')
    .filterBounds(geom)
    .filterDate('2024-01-01', '2024-12-31')
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
    .map(function(img) {
      return img.normalizedDifference(['B3', 'B8']).rename('NDWI');
    });

  var ndwiMedian = s2.median().clip(geom);
  var waterMask = ndwiMedian.gt(0);

  var waterArea = waterMask.multiply(ee.Image.pixelArea())
    .reduceRegion({
      reducer: ee.Reducer.sum(),
      geometry: geom,
      scale: 10,
      maxPixels: 1e9
    })
    .values()
    .get(0);

  // Normalize stress (simple scale)
  var stress = ee.Number(1).subtract(
    ee.Number(waterArea).divide(ee.Number(geom.area()))
  ).multiply(100);

  return stress;
}


// Compute final risk score for all lakes
var lakeRiskScores = lakes.map(function(lake) {

  var lakeName = lake.get('name');

  var encroachment = getBuiltupPercentage(lake);
  var waterStress = getWaterStress(lake);

  var riskScore = ee.Number(encroachment).multiply(0.6)
    .add(ee.Number(waterStress).multiply(0.4));

  return ee.Feature(null, {
    Lake: lakeName,
    Encroachment_Percent: encroachment,
    Water_Stress_Score: waterStress,
    Risk_Score: riskScore
  });
});

print('Lake Risk Scores', lakeRiskScores);


// Add risk category based on Risk_Score
var lakeRiskWithCategory = lakeRiskScores.map(function(f) {
  var score = ee.Number(f.get('Risk_Score'));

  var category = ee.Algorithms.If(
    score.gte(70), 'Critical',
    ee.Algorithms.If(
      score.gte(50), 'High',
      ee.Algorithms.If(
        score.gte(30), 'Medium',
        'Low'
      )
    )
  );

  return f.set('Risk_Category', category);
});

print('Lake Risk Scores with Category', lakeRiskWithCategory);


// Export final lake risk assessment to CSV
Export.table.toDrive({
  collection: lakeRiskWithCategory,
  description: 'Bengaluru_Lakes_Risk_Assessment_2024',
  fileFormat: 'CSV'
});