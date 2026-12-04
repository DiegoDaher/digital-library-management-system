import 'dart:convert';
import 'package:http/http.dart' as http;
class Api {
  static const base = String.fromEnvironment('API_URL', defaultValue: 'http://localhost:3333/api');
  String? token;
  Future<dynamic> call(String method, String path, [Map<String,dynamic>? body]) async {
    final req = http.Request(method, Uri.parse('$base$path'));
    req.headers.addAll({'Accept':'application/json','Content-Type':'application/json', if(token != null) 'Authorization':'Bearer $token'});
    if(body != null) req.body=jsonEncode(body);
    final res = await http.Response.fromStream(await req.send()).timeout(const Duration(seconds: 15));
    final data = res.body.isEmpty ? null : jsonDecode(res.body);
    if(res.statusCode >= 400) throw Exception(data is Map ? data['message'] ?? 'Request failed' : 'Request failed');
    return data;
  }
}
