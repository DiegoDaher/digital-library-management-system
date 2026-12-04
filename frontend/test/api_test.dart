import 'package:flutter_test/flutter_test.dart';
import 'package:digital_library/core/api.dart';
void main(){test('Default API base is configured',(){expect(Api.base,isNotEmpty);});test('New client starts unauthenticated',(){expect(Api().token,isNull);});}
